import Notification from '../models/Notification.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const getNotifications = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const query = { userId: req.user._id, businessId: req.user.businessId };
    if (req.query.unreadOnly === 'true') query.isRead = false;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ userId: req.user._id, businessId: req.user.businessId, isRead: false }),
    ]);
    res.status(200).json(new ApiResponse(200, {
      notifications,
      total,
      unreadCount,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
    }, 'Notifications retrieved'));
  } catch (error) { next(error); }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id, businessId: req.user.businessId },
      { isRead: true },
      { new: true },
    );
    if (!notification) throw new ApiError(404, 'Notification not found');
    res.status(200).json(new ApiResponse(200, { notification }, 'Notification marked as read'));
  } catch (error) { next(error); }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { userId: req.user._id, businessId: req.user.businessId, isRead: false },
      { isRead: true },
    );
    res.status(200).json(new ApiResponse(200, { modifiedCount: result.modifiedCount }, 'Notifications marked as read'));
  } catch (error) { next(error); }
};
