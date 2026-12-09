// [NEW] ---- PASSWORD RULES: 8+ chars, lowercase, uppercase, number ----
// Do NOT use this on login, so existing accounts can still sign in.
export function validatePassword(password) {
  if (!password || password.length < 8) {
    return "Password must be at least 8 characters.";
  }

  if (!/[a-z]/.test(password)) {
    return "Password must include a lowercase letter.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password must include an uppercase letter.";
  }

  if (!/[0-9]/.test(password)) {
    return "Password must include a number.";
  }

  return "";
}

export function validateLogin(email, password) {
  if (!email || !password) {
    return "Please fill in all fields.";
  }

  if (!email.includes("@")) {
    return "Please enter a valid email.";
  }

  if (password.length < 6) {
    return "Password must be at least 6 characters.";
  }

  return "";
}

export function validateRegister(
  name,
  email,
  password,
  confirmPassword
) {
  if (!name || !email || !password || !confirmPassword) {
    return "Please fill in all fields.";
  }

  if (!email.includes("@")) {
    return "Please enter a valid email.";
  }

  // [CHANGED] was: password.length < 6. Now uses the strong password rules.
  const passwordError = validatePassword(password);

  if (passwordError) {
    return passwordError;
  }

  if (password !== confirmPassword) {
    return "Passwords do not match.";
  }

  return "";
}

export function validateGetVerified(
  companyName, companyLoc, selectedFiles
) {
  if (!companyName || !companyLoc){
    return "Please fill all the requirements"
  }

  if (selectedFiles.length === 0){
    return "Please upload at least one verification document"
  }
  
}