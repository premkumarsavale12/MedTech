export const getDailyAlertWindow = (now = new Date()) => {
  const expiryLimit = new Date(now);
  expiryLimit.setDate(expiryLimit.getDate() + 30);
  const paymentDueBefore = new Date(now);
  paymentDueBefore.setDate(paymentDueBefore.getDate() - 7);
  return { expiryLimit, paymentDueBefore };
};

export const getDailyNotificationKey = (type, entityId, now = new Date()) =>
  `${type}:${entityId}:${now.toISOString().slice(0, 10)}`;
