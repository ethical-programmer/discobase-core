const axios = require('axios');
const chalk = require('chalk');

async function checkForUpdates(currentVersion) {
    try {
        const response = await axios.get('https://registry.npmjs.org/discobase-core/latest', {
            timeout: 3000
        });
        
        const latestVersion = response.data.version;
        
        if (latestVersion && latestVersion !== currentVersion) {
            console.log(
                chalk.yellow.bold('🎉 New DiscoBase Update Available! ') +
                chalk.gray(`v${currentVersion}`) + chalk.yellow(' → ') + chalk.green.bold(`v${latestVersion}`) +
                chalk.gray(' | Run: ') + chalk.cyan('npm update discobase-core') + chalk.gray(' to update')
            );
        }
    } catch (error) {
        // Silently fail - don't interrupt bot startup
    }
}

module.exports = { checkForUpdates };
