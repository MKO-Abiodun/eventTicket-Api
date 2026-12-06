const requestLogger = (req, res, next) => {
    const timestamps = new Date().toISOString();
    console.log(`${req.method} ${req.path} - ${timestamps} 
        ${req.ip} ${req.headers['user-agent']} ${req.url}`);
    next();
}

module.exports = requestLogger;