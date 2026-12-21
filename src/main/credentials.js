/**
 * credentials.js
 * Secure storage and validation of multi-cloud credentials using keytar.
 */

const keytar = require('keytar');
const { CloudWatchClient, ListMetricsCommand } = require('@aws-sdk/client-cloudwatch');
const { withRetry } = require('./collector/utils');
const logger = require('./logger');

const SERVICE_NAME = 'CloudSight';

/**
 * Saves credentials securely using keytar.
 * @param {string} provider - aws | azure | gcp
 * @param {string} profileName 
 * @param {object} credentialsObj 
 */
async function saveCredentials(provider, profileName, credentialsObj) {
    const accountKey = `${provider}:${profileName}`;
    const secret = JSON.stringify(credentialsObj);
    await keytar.setPassword(SERVICE_NAME, accountKey, secret);
    logger.info(`${provider.toUpperCase()} credentials saved for profile: ${profileName}`);
}

/**
 * Fetches credentials from keytar.
 */
async function getCredentials(provider, profileName) {
    const accountKey = `${provider}:${profileName}`;
    const secret = await keytar.getPassword(SERVICE_NAME, accountKey);
    if (!secret) return null;
    return JSON.parse(secret);
}

/**
 * Deletes credentials from keytar.
 */
async function deleteCredentials(provider, profileName) {
    const accountKey = `${provider}:${profileName}`;
    const deleted = await keytar.deletePassword(SERVICE_NAME, accountKey);
    if (deleted) {
        logger.info(`${provider.toUpperCase()} credentials deleted for profile: ${profileName}`);
    }
    return deleted;
}

/**
 * Checks the saved AWS credentials for a profile with a real CloudWatch call.
 * @param {string} profileName
 * @param {string} [region]
 * @returns {Promise<{ success: boolean; error?: string }>}
 */
async function validateAWSCredentials(profileName, region = 'us-east-1') {
    const saved = await getCredentials('aws', profileName);
    if (!saved) return { success: false, error: 'Credentials not found' };

    const client = new CloudWatchClient({
        region,
        credentials: { accessKeyId: saved.accessKeyId, secretAccessKey: saved.secretAccessKey }
    });

    try {
        await withRetry(() => client.send(new ListMetricsCommand({})));
        return { success: true };
    } catch (err) {
        logger.error('AWS validation failed', { error: err.message });
        return { success: false, error: err.message };
    } finally {
        client.destroy();
    }
}

// Keep legacy exports for backward compatibility if needed, but promote new ones
module.exports = {
    saveCredentials,
    getCredentials,
    deleteCredentials,
    saveAWSCredentials: (profile, id, secret) => saveCredentials('aws', profile, { accessKeyId: id, secretAccessKey: secret }),
    getAWSCredentials: (profile) => getCredentials('aws', profile),
    deleteAWSCredentials: (profile) => deleteCredentials('aws', profile),
    validateAWSCredentials
};
