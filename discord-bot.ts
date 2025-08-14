import { Client, GatewayIntentBits, Events, AttachmentBuilder, EmbedBuilder, Message } from 'discord.js';
import { GBX } from 'gbx';
import sharp from 'sharp';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

// Type definitions
interface ThumbnailData {
  buffer: Buffer;
  fileName: string;
  size: number;
}

interface MedalTimes {
  bronze?: number;
  silver?: number;
  gold?: number;
}

interface MapInfo {
  environment?: string;
  cost?: number;
  mapUid?: string;
  isMultilap?: boolean;
}

interface MapData {
  mapName: string;
  authorLogin: string;
  authorNickname: string;
  authorTime: number;
  thumbnail: ThumbnailData | null;
  medalTimes: MedalTimes;
  mapInfo: MapInfo;
}

class DiscordGbxMapParser {
  private cleanMapName(mapName: string): string {
    if (!mapName) return mapName;
    // Remove color and formatting codes like $o, $i, $a00, etc.
    return mapName.replace(/\$[a-zA-Z0-9]{1,3}/g, "").trim();
  }

  private formatTime(timeMs: number): string {
    if (!timeMs) return "N/A";
    const minutes = Math.floor(timeMs / 60000);
    const seconds = Math.floor((timeMs % 60000) / 1000);
    const milliseconds = timeMs % 1000;
    return `${minutes}:${seconds.toString().padStart(2, "0")}.${milliseconds
      .toString()
      .padStart(3, "0")}`;
  }

  private async extractThumbnail(data: Buffer, mapName: string): Promise<ThumbnailData | null> {
    try {
      const thumbnailStartMarker = Buffer.from('<Thumbnail.jpg>');
      const thumbnailEndMarker = Buffer.from('</Thumbnail.jpg>');
      
      const thumbnailBegin = data.indexOf(thumbnailStartMarker) + thumbnailStartMarker.length;
      const thumbnailEnd = data.indexOf(thumbnailEndMarker);
      
      if (thumbnailBegin > thumbnailStartMarker.length && thumbnailBegin < thumbnailEnd) {
        const thumbnailBuffer = data.subarray(thumbnailBegin, thumbnailEnd);
        
        // Process with Sharp (flip because TM stores thumbnails upside-down)
        const processedThumbnail = await sharp(thumbnailBuffer)
          .flip()
          .jpeg({ quality: 90 })
          .toBuffer();
        
        const cleanName = this.cleanMapName(mapName).replace(/[<>:"/\\|?*]/g, '_');
        const fileName = `${cleanName}_thumbnail.jpg`;

        return {
          buffer: processedThumbnail,
          fileName,
          size: processedThumbnail.length
        };
      }
      
      return null;
    } catch (error) {
      console.error(`Error processing thumbnail: ${(error as Error).message}`);
      return null;
    }
  }

  async parseMapFromBuffer(data: Buffer): Promise<MapData> {
    try {
      const gbx = new GBX(data);
      const result = await gbx.parse() as any;

      // Extract thumbnail
      const thumbnail = await this.extractThumbnail(data, result.mapName);

      return {
        mapName: this.cleanMapName(result.mapName),
        authorLogin: result.authorLogin,
        authorNickname: result.authorNickname,
        authorTime: result.authorTime,
        thumbnail: thumbnail,
        medalTimes: {
          bronze: result.bronzeTime,
          silver: result.silverTime,
          gold: result.goldTime
        },
        mapInfo: {
          environment: result.environment,
          cost: result.cost,
          mapUid: result.mapUid,
          isMultilap: result.isMultilap
        }
      };
    } catch (error) {
      throw new Error(`Failed to parse GBX file: ${(error as Error).message}`);
    }
  }

  async downloadAttachment(url: string): Promise<Buffer> {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to download file: ${response.statusText}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error) {
      throw new Error(`Error downloading attachment: ${(error as Error).message}`);
    }
  }

  createMapEmbed(mapData: MapData, submittedBy: string): EmbedBuilder {
    const embed = new EmbedBuilder()
      .setTitle(`🏁 Map Submission: ${mapData.mapName}`)
      .setColor(0x00FF00)
      .addFields(
        { name: '🏷️ Map Name', value: mapData.mapName, inline: true },
        { name: '👤 Author', value: `${mapData.authorNickname} (${mapData.authorLogin})`, inline: true },
        { name: '⏱️ Author Time', value: this.formatTime(mapData.authorTime), inline: true },
        { name: '🥉 Bronze Time', value: this.formatTime(mapData.medalTimes.bronze || 0), inline: true },
        { name: '🥈 Silver Time', value: this.formatTime(mapData.medalTimes.silver || 0), inline: true },
        { name: '🥇 Gold Time', value: this.formatTime(mapData.medalTimes.gold || 0), inline: true },
        { name: '🌍 Environment', value: mapData.mapInfo.environment || 'Unknown', inline: true },
        { name: '💰 Cost', value: `${mapData.mapInfo.cost || 'Unknown'} coppers`, inline: true },
        { name: '🔄 Multilap', value: mapData.mapInfo.isMultilap ? 'Yes' : 'No', inline: true },
        { name: '📤 Submitted By', value: submittedBy, inline: false }
      )
      .setTimestamp()
      .setFooter({ text: 'Trackmania Map Submission Bot' });

    return embed;
  }
}

class TrackmaniaSubmissionBot {
  private client: Client;
  private parser: DiscordGbxMapParser;

  constructor() {
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
      ]
    });
    this.parser = new DiscordGbxMapParser();
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    this.client.once(Events.ClientReady, (readyClient) => {
      console.log(`✅ Bot ready! Logged in as ${readyClient.user?.tag}`);
    });

  // Extra diagnostics to help when the bot "doesn't run"
  this.client.on('debug', (m) => console.log(`[discord.js:debug] ${m}`));
  this.client.on('warn', (m) => console.warn(`[discord.js:warn] ${m}`));
  this.client.on('shardError', (error) => console.error('[discord.js:shardError]', error));
  this.client.on('shardDisconnect', (event, id) => console.warn(`[discord.js:shardDisconnect] shard ${id} code=${event.code} reason=${event.reason}`));

    this.client.on(Events.MessageCreate, async (message: Message) => {
      if (message.author.bot) return;

      // Check if message has .Map.Gbx attachment
      const gbxAttachment = message.attachments.find(attachment => 
        attachment.name?.toLowerCase().endsWith('.map.gbx') || 
        attachment.name?.toLowerCase().endsWith('.gbx')
      );

      if (gbxAttachment) {
        await this.handleMapSubmission(message, gbxAttachment);
      }

      // Help command
      if (message.content.toLowerCase().includes('!maphelp')) {
        await this.sendHelpMessage(message);
      }
    });

    this.client.on(Events.Error, (error) => {
      console.error('Discord client error:', error);
    });
  }

  private async handleMapSubmission(message: Message, attachment: any): Promise<void> {
    try {
      // Send initial processing message
      const processingMessage = await message.reply('🔄 Processing your map submission...');

      // Download and parse the map
      const mapData = await this.processMapFile(attachment.url);

      // Create embed
      const embed = this.parser.createMapEmbed(mapData, message.author.tag);

      // Prepare files to send
  const files: AttachmentBuilder[] = [];
      
      // Add thumbnail if available
      if (mapData.thumbnail) {
        files.push(new AttachmentBuilder(mapData.thumbnail.buffer, { name: 'thumbnail.jpg' }));
        embed.setThumbnail('attachment://thumbnail.jpg');
      }

      // Create JSON file with map data
      const jsonData = JSON.stringify({
        ...mapData,
        submittedBy: message.author.tag,
        submittedAt: new Date().toISOString(),
        originalFileName: attachment.name,
        thumbnail: mapData.thumbnail ? {
          ...mapData.thumbnail,
          buffer: undefined // Don't include buffer in JSON
        } : null
      }, null, 2);

  const jsonFileName = `${mapData.mapName.replace(/[<>:"/\\|?*]/g, '_')}_submission.json`;
  files.push(new AttachmentBuilder(Buffer.from(jsonData, 'utf-8'), { name: jsonFileName }));

      // Edit the processing message with results
      await processingMessage.edit({
        content: '✅ **Map submission processed successfully!**',
        embeds: [embed],
        files: files
      });

  // No temp files to cleanup anymore
    } catch (error) {
      console.error('Error processing map submission:', error);
      await message.reply(`❌ **Error processing your map:**\n\`\`\`${(error as Error).message}\`\`\``);
    }
  }

  private async processMapFile(attachmentUrl: string): Promise<MapData> {
    // Download the attachment
    const mapBuffer = await this.parser.downloadAttachment(attachmentUrl);
    
    // Parse the map
    const mapData = await this.parser.parseMapFromBuffer(mapBuffer);
    
    return mapData;
  }

  private async sendHelpMessage(message: Message): Promise<void> {
    const helpEmbed = new EmbedBuilder()
      .setTitle('🏁 Trackmania Map Submission Bot')
      .setColor(0x0099FF)
      .setDescription('Submit your Trackmania maps for review!')
      .addFields(
        { 
          name: '📤 How to Submit', 
          value: 'Simply upload a `.Map.Gbx` file to any channel where this bot can see messages!', 
          inline: false 
        },
        { 
          name: '📋 What You Get', 
          value: '• Map information (name, author, times)\n• Medal times (Bronze, Silver, Gold)\n• Map thumbnail\n• Environment and cost details\n• JSON file with all data', 
          inline: false 
        },
        { 
          name: '🔧 Supported Files', 
          value: '• `.Map.Gbx` (Trackmania maps)\n• `.Challenge.Gbx` (older format)', 
          inline: false 
        }
      )
      .setFooter({ text: 'The bot will automatically process any uploaded .gbx files!' })
      .setTimestamp();

    await message.reply({ embeds: [helpEmbed] });
  }

  public async start(): Promise<void> {
    const token = process.env.DISCORD_BOT_TOKEN;
    if (!token) {
      throw new Error('DISCORD_BOT_TOKEN not found in environment variables');
    }
  console.log('🚀 Attempting to login to Discord...');
    await this.client.login(token);
  }

  public async stop(): Promise<void> {
    await this.client.destroy();
  }
}

// Export for use
export { TrackmaniaSubmissionBot, DiscordGbxMapParser };

// Start the bot if this file is run directly
(() => {
  let isDirect = false;
  try {
    const thisFile = fileURLToPath(import.meta.url);
    const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
    isDirect = path.resolve(thisFile) === entry;
  } catch {}

  if (isDirect) {
    console.log('▶️  Starting bot (direct run detected)...');
    const bot = new TrackmaniaSubmissionBot();

    bot.start().catch(error => {
      console.error('Failed to start bot:', error);
      process.exit(1);
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      console.log('Shutting down bot...');
      await bot.stop();
      process.exit(0);
    });
  } else {
    // Uncomment if you want to see when it's imported but not started automatically
    // console.log('ℹ️  discord-bot.ts imported as a module; not starting automatically');
  }
})();
