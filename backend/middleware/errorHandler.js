const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';

    if (err.name === 'MulterError') {
        statusCode = 400;
        message = err.message || 'File upload error';
    } else if (err.message && err.message.includes('Only JPG, PNG and WebP images are allowed')) {
        statusCode = 400;
    }

    //handle common mongoose errors cleanly
    if(err.name === 'CastError'){
        statusCode = 400;
        message = `Invalid ${err.path}: ${err.value}`
    }
    else if(err.code === 11000){
        statusCode = 409;
        const fields = Object.keys(err.keyValue || {}).join(', ');
        message = fields ? `Duplicate value for: ${fields}` : "Duplicate record";
    }
    else if(err.name === 'ValidationError'){
        statusCode = 400;
        message = Object.values(err.errors).map(e => e.message).join(', ');
    }


    if(statusCode >= 500 || !err.isOperational){
        console.error("UNEXPECTED ERROR:", err);
    }
    else{
        console.warn(`OPERATIONAL ERROR [${statusCode}]: ${message}`);
    }

    const response = {
        success: false,
        message,
    };

    if(err.errors){
        response.errors = err.errors;
    }

    if(process.env.NODE_ENV !== 'production' && err.stack){
        response.stack = err.stack;
    }

    res.status(statusCode).json(response);
};

module.exports = errorHandler;