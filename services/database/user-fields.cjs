function normalizeName(value) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && Array.from(name).length <= 250 ? name : null;
}

function normalizePhone(value) {
  if (typeof value !== "string") return null;
  const digits = value.replace(/[\s()-]/g, "").replace(/^\+91(?=\d{10}$)/, "");
  return /^\d{10}$/.test(digits) ? digits : null;
}

// Preserve verified history from the original boolean during the Y/N transition.
function googleHistory(user) {
  const verified = user.googleloginyn === "Y" || user.has_signed_in_with_google === true;
  return { googleloginyn: verified ? "Y" : "N", has_signed_in_with_google: verified };
}

module.exports = { normalizeName, normalizePhone, googleHistory };
