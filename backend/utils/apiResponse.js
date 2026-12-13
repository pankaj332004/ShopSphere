
// // Standard success response
// const successResponse = (message, data) => {
//   return res.status(statusCode).json({
//     success: true,
//     message,
//     data,
//   });
// };

// // Standard error response
// const errorResponse = (message) => {
//   return res.status(statusCode).json({
//     success: false,
//     message,
//     data: null,
//   });
// };

// module.exports = {
//   successResponse,
//   errorResponse,
// };


const successResponse = (
    res,
    statusCode = 200,
    message = "Success",
    data = null
) => {
    return res.status(statusCode).json({
        success: true,
        message,
        data
    });
};

const errorResponse = (
    res,
    statusCode = 500,
    message = "Internal server error"
) => {
    return res.status(statusCode).json({
        success: false,
        message,
        data: null
    });
};

module.exports = {
    successResponse,
    errorResponse
};
