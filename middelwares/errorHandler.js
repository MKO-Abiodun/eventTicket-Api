const errorHandler = (err, req, res, next) => {
    console.log(err.stack);
    const status = res.status? res.status : 500;
    res.status(status);
    res.json({
        message: err.message,
    });
}

module.exports = errorHandler;