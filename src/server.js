const app = require('./app');
const { pool, init } = require('./db');

const PORT = process.env.PORT || 3000;

async function start() {
    await init();

    const server = app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
    });

    function shutdown(signal) {
        console.log(`${signal} received, shutting down`);
        server.close(async () => {
            await pool.end();
            process.exit(0);
        });
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
});