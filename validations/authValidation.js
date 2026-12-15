

export function validatePassword(password) {
  if (!password || password.length < 12) {
    return "Password must be at least 12 characters.";
  }

  if (/\s/.test(password)) {
    return "Password must not contain blank spaces.";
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

  // [NEW] special character check
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return "Password must include a special character (for example ! @ # $ %).";
  }
  
  // [NEW] maximum length check
  if (password.length > 32) {
    return "Password must be at most 32 characters.";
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