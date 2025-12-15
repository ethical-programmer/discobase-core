// ──────────────[ Discord.js Client & Intents ]──────────────
const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
const chalk = require('chalk');
const figlet = require('figlet');
const fs = require('fs');
const path = require('path');

// ──────────────[ Function Handlers ]──────────────
const { eventsHandler } = require('./handlers/handelEvents');
const { handleCommands } = require('./handlers/handleCommands');
const { prefixHandler } = require('./handlers/prefixHandler');
const { checkMissingIntents } = require('./handlers/requiredIntents');
const { antiCrash } = require('./handlers/antiCrash');
const { initActivityTracker } = require('./handlers/activityTracker');
const { checkForUpdates } = require('./utils/updateChecker');

class DiscoBase {
    constructor(options = {}) {
        // Load configurations
        const configPath = options.configPath || path.join(process.cwd(), 'config.json');
        const discobasePath = options.discobasePath || path.join(process.cwd(), 'discobase.json');
        
        this.config = this.loadConfig(configPath);
        this.discobaseConfig = this.loadConfig(discobasePath);
        
        // Set paths
        this.paths = {
            commands: options.commandsPath || path.join(process.cwd(), 'src/commands'),
            messages: options.messagesPath || path.join(process.cwd(), 'src/messages'),
            events: options.eventsPath || path.join(process.cwd(), 'src/events'),
            functions: options.functionsPath || path.join(process.cwd(), 'src/functions'),
            schemas: options.schemasPath || path.join(process.cwd(), 'src/schemas')
        };
        
        // Create Discord client with custom options or defaults
        const defaultClientOptions = {
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMembers,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent,
                GatewayIntentBits.DirectMessages
            ],
            partials: [Partials.Channel]
        };
        
        // Merge custom client options with defaults
        const clientOptions = options.clientOptions 
            ? { ...defaultClientOptions, ...options.clientOptions }
            : defaultClientOptions;
            
        this.client = new Client(clientOptions);
        
        // Initialize collections
        this.client.commands = new Collection();
        this.client.prefix = new Collection();
        
        // Store config in client for handlers to access
        this.client.config = this.config;
        this.client.discobaseConfig = this.discobaseConfig;
        
        // Dashboard options
        this.enableDashboard = options.dashboard !== false; // Default true
        this.dashboardStarted = false;
        
        this.gradient = null;
    }
    
    loadConfig(configPath) {
        try {
            if (fs.existsSync(configPath)) {
                return JSON.parse(fs.readFileSync(configPath, 'utf8'));
            }
            return {};
        } catch (error) {
            console.error(chalk.red(`Failed to load config from ${configPath}:`), error);
            return {};
        }
    }
    
    async loadGradient() {
        const mod = await import('gradient-string');
        return mod.default;
    }
    
    async printAsciiArt() {
        return new Promise((resolve, reject) => {
            figlet('Discobase', {
                font: 'ANSI Shadow',
                horizontalLayout: 'default',
                verticalLayout: 'default',
                width: 100,
                whitespaceBreak: true
            }, (err, data) => {
                if (err) {
                    console.log(chalk.red('Something went wrong with ASCII art...'));
                    console.dir(err);
                    resolve();
                    return;
                }
                
                const lines = data.split('\n');
                console.log('\n');
                // Use cyan/magenta gradient like old version
                const width = Math.max(...lines.map(line => line.length));
                const horizontalBorder = '═'.repeat(width + 4);
                const topBorder = '╔' + horizontalBorder + '╗';
                const bottomBorder = '╚' + horizontalBorder + '╝';
                
                console.log();
                console.log(chalk.cyan(topBorder));
                lines.forEach(line => {
                    const padding = ' '.repeat(width - line.length);
                    // Use simple chalk color instead of gradient
                    const coloredLine = chalk.cyan(line);
                    console.log(chalk.cyan('║ ') + coloredLine + padding + chalk.cyan(' ║'));
                });
                console.log(chalk.cyan(bottomBorder));
                
                const versionText = `v${require('../package.json').version}`;
                const authorText = 'The Ultimate Discord Bot toolkit!';
                const infoLine = `DiscoBase ${versionText} | ${authorText}`;
                const infoWidth = infoLine.length + 4;
                const infoBoxTop = '┌' + '─'.repeat(infoWidth) + '┐';
                const infoBoxBottom = '└' + '─'.repeat(infoWidth) + '┘';
                
                console.log();
                console.log(chalk.gray(infoBoxTop));
                console.log(chalk.gray('│ ') + chalk.white.bold(infoLine) + chalk.gray(' │'));
                console.log(chalk.gray(infoBoxBottom));
                console.log();
                
                resolve();
            });
        });
    }
    
    logger(type, message) {
        const timestamp = new Date().toLocaleTimeString();
        let icon, prefix, color;
        
        switch(type.toUpperCase()) {
            case 'SUCCESS':
                icon = '✓';
                prefix = 'SUCCESS';
                color = chalk.green;
                break;
            case 'INFO':
                icon = 'ℹ';
                prefix = 'INFO';
                color = chalk.blue;
                break;
            case 'WARNING':
                icon = '⚠';
                prefix = 'WARNING';
                color = chalk.yellow;
                break;
            case 'ERROR':
                icon = '✖';
                prefix = 'ERROR';
                color = chalk.red;
                break;
            default:
                icon = '•';
                prefix = type;
                color = chalk.white;
        }
        
        const timeBox = chalk.gray(`[${timestamp}]`);
        const typeBox = color(`${icon} ${prefix.padEnd(10)}`);
        const messageText = chalk.white(`${message}`);
        
        console.log(`${timeBox} ${typeBox} ${chalk.gray('│')} ${messageText}`);
    }
    
    createHeader(title, icon, color) {
        const width = 80;
        const titleText = ` ${icon}  ${title} `;
        const padding = width - titleText.length;
        const leftPad = Math.floor(padding / 2);
        const rightPad = padding - leftPad;
        
        console.log();
        console.log(chalk.gray('┌' + '─'.repeat(width - 2) + '┐'));
        console.log(chalk.gray('│') + 
                   chalk.gray('─'.repeat(leftPad)) + 
                   color.bold(titleText) + 
                   chalk.gray('─'.repeat(rightPad)) + 
                   chalk.gray('│'));
        console.log(chalk.gray('└' + '─'.repeat(width - 2) + '┘'));
    }
    
    async start() {
        try {
            // Setup anti-crash handlers
            antiCrash(this.config);
            
            // Load gradient and print banner
            this.gradient = await this.loadGradient();
            await this.printAsciiArt();
            
            // Check for updates
            const packageJson = require('../package.json');
            await checkForUpdates(packageJson.version);
            
            this.createHeader('LOADING COMPONENTS', '⚙️', chalk.magenta);
            
            // Load prefix commands BEFORE events and login
            this.logger('INFO', 'Loading prefix commands...');
            prefixHandler(this.client, this.paths.messages);
            this.logger('SUCCESS', `Prefix commands loaded successfully! (${this.client.prefix.size} commands)`);
            
            if (this.client.prefix.size > 0) {
                const commandNames = Array.from(this.client.prefix.keys()).join(', ');
                this.logger('INFO', `Available prefix commands: ${commandNames}`);
            }
            
            // Load function handlers
            if (fs.existsSync(this.paths.functions)) {
                require('./handlers/functionHandler');
            }
            
            // Load event handlers
            this.logger('INFO', 'Loading event handlers...');
            await eventsHandler(this.client, this.paths.events);
            this.logger('SUCCESS', 'Event handlers loaded successfully!');
            
            // Load internal framework events
            this.logger('INFO', 'Loading framework events...');
            await eventsHandler(this.client, path.join(__dirname, 'events'));
            this.logger('SUCCESS', 'Framework events loaded successfully!');
            
            // Check for missing intents
            checkMissingIntents(this.client);
            
            // Login to Discord
            this.logger('INFO', 'Connecting to Discord...');
            await this.client.login(this.config.bot.token);
            this.logger('SUCCESS', `Bot "${this.client.user.username}" logged in successfully!`);
            
            // Load slash commands AFTER login
            this.logger('INFO', 'Loading slash commands...');
            await handleCommands(this.client, this.paths.commands, this.config);
            this.logger('SUCCESS', `Slash commands loaded successfully! (${this.client.commands.size} commands)`);
            
            // Initialize activity tracker
            if (this.discobaseConfig.activityTracker?.enabled !== false) {
                initActivityTracker(path.join(process.cwd()));
                this.logger('SUCCESS', 'Activity tracker initialized for all project folders');
            }
            
            // Start dashboard if enabled
            if (this.enableDashboard) {
                this.startDashboard();
            }
            
            this.createHeader('BOT READY', '🚀', chalk.green);
            
        } catch (error) {
            if (error.message === "An invalid token was provided.") {
                this.logger('ERROR', 'The token provided for the Discord bot is invalid. Please check your configuration.');
            } else {
                this.logger('ERROR', `Failed to start bot: ${error.message}`);
                console.error(error);
            }
            process.exit(1);
        }
    }
    
    getClient() {
        return this.client;
    }
    
    startDashboard() {
        if (this.dashboardStarted) {
            this.logger('WARNING', 'Dashboard is already running');
            return;
        }
        
        try {
            const dashboardModule = require('../admin/dashboard.js');
            dashboardModule(this.client);
            this.dashboardStarted = true;
            this.logger('SUCCESS', 'Admin dashboard started successfully');
        } catch (error) {
            this.logger('ERROR', `Failed to start dashboard: ${error.message}`);
        }
    }
}

module.exports = { DiscoBase };
