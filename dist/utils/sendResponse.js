const sendResponse = (res, payload) => {
    res.status(payload.statusCode).json({
        success: true,
        message: payload.message,
        data: payload.data,
    });
};
export default sendResponse;
