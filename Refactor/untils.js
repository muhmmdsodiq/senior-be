const getUserId = (authorization) => {
  let tokenUser = String(authorization)
    .replace("Bearer ", "")
    .replace(/"/g, "");
  let userId;

  if (tokenUser && tokenUser !== "undefined") {
    userId = common.getUserId(tokenUser);
  }

  return userId;
};
