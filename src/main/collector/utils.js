/**
 * utils.js – Collector utility functions.
 */

/**
 * Executes a function with exponential backoff retry logic.
 * @param {Function} fn - Async function to execute.
 * @param {number} maxRetries - Maximum number of retries.
 * @param {number} initialDelay - Initial delay in ms.
 * @returns {Promise<any>}
 */
async function withRetry(fn, maxRetries = 3, initialDelay = 1000) {
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (err) {
            lastError = err;
            if (attempt === maxRetries) break;

            const delay = initialDelay * Math.pow(2, attempt);
            console.warn(`Retry attempt ${attempt + 1} after ${delay}ms due to: ${err.message}`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
    throw lastError;
}

module.exports = { withRetry };
