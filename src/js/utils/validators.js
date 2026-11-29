export function validateEmail(email) {
  const trimmed = String(email || "").trim();
  if (!trimmed) {
    return { valid: false, message: "Email wajib diisi." };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return { valid: false, message: "Format alamat email tidak valid." };
  }
  return { valid: true, value: trimmed };
}

export function validatePassword(password) {
  const value = String(password || "");
  if (!value) {
    return { valid: false, message: "Kata sandi wajib diisi." };
  }
  if (value.length < 6) {
    return { valid: false, message: "Kata sandi minimal 6 karakter." };
  }
  return { valid: true, value };
}

export function validateNominalRupiah(rawValue, { min = 1, max = Infinity } = {}) {
  const numericValue = typeof rawValue === "number" ? Math.trunc(rawValue) : Number(String(rawValue || "").replace(/\D/g, ""));

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return { valid: false, value: 0, message: "Nominal harus berupa angka lebih dari 0." };
  }

  if (numericValue < min) {
    return {
      valid: false,
      value: numericValue,
      message: `Nominal minimal adalah Rp ${min.toLocaleString("id-ID")}.`,
    };
  }

  if (numericValue > max) {
    return {
      valid: false,
      value: numericValue,
      message: `Nominal maksimal adalah Rp ${max.toLocaleString("id-ID")}.`,
    };
  }

  return { valid: true, value: numericValue, message: "" };
}

export function validateProofFile(file, maxSizeMB = 5) {
  if (!file) {
    return { valid: false, message: "Bukti transfer wajib diunggah." };
  }
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      message: "Format file harus JPG, PNG, WEBP, atau PDF.",
    };
  }
  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      message: `Ukuran file maksimal ${maxSizeMB} MB.`,
    };
  }
  return { valid: true, value: file };
}
