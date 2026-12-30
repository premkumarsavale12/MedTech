export const isCurrentSessionVersion = (tokenVersion, userVersion) => (
  Number.isInteger(tokenVersion)
  && Number.isInteger(userVersion)
  && tokenVersion === userVersion
);
