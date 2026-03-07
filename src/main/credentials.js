/**
 * credentials.js
 * Secure storage and validation of multi-cloud credentials using keytar.
 */

const keytar = require('keytar');
const { CloudWatchClient, ListMetricsCommand } = require('@aws-sdk/client-cloudwatch');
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
 * Validates AWS credentials (placeholder for Azure/GCP validation).
 */
async function validateAWSCredentials(accessKeyId, secretAccessKey, region = 'us-east-1') {
    const client = new CloudWatchClient({
        region,
        credentials: { accessKeyId, secretAccessKey }
    });

    try {
        const command = new ListMetricsCommand({ MaxRecords: 1 });
        await client.send(command);
        return true;
    } catch (err) {
        logger.error(`AWS validation failed`, { error: err.message });
        return false;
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
