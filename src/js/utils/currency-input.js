const nativeValueDescriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");

/**
 * Mengubah angka atau string angka menjadi format titik ribuan (contoh: 10000 -> "10.000")
 */
export function formatThousandDots(value) {
  if (value === null || value === undefined || value === "") return "";

  let rawDigits = "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    rawDigits = String(Math.max(0, Math.trunc(value)));
  } else {
    const str = String(value).trim();
    const normalized = /^\d+\.\d{1,2}$/.test(str) ? str.split(".")[0] : str;
    rawDigits = normalized.replace(/\D/g, "");
  }

  if (!rawDigits) return "";

  const cleanDigits = rawDigits.replace(/^0+(?=\d)/, "");
  return cleanDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Mengembalikan string bertitik ribuan menjadi bilangan bulat murni (contoh: "10.000" -> 10000)
 */
export function parseThousandDots(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.trunc(value) : 0;
  }
  const digits = String(value || "").replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

/**
 * Memasang auto-formatter titik ribuan pada satu elemen <input>
 */
export function attachCurrencyFormatter(input) {
  if (!input || input.dataset.currencyBound === "true") return;
  input.dataset.currencyBound = "true";

  if (input.type === "number") {
    input.type = "text";
  }
  input.setAttribute("inputmode", "numeric");
  input.setAttribute("autocomplete", "off");

  if (nativeValueDescriptor?.get && nativeValueDescriptor?.set) {
    Object.defineProperty(input, "value", {
      configurable: true,
      get() {
        return nativeValueDescriptor.get.call(this);
      },
      set(nextVal) {
        const formatted = formatThousandDots(nextVal);
        nativeValueDescriptor.set.call(this, formatted);
      },
    });
  }

  if (input.value) {
    input.value = input.value;
  }

  input.addEventListener("input", () => {
    const currentText = nativeValueDescriptor ? nativeValueDescriptor.get.call(input) : input.value;

    const selectionStart = input.selectionStart ?? currentText.length;
    const digitsBeforeCaret = currentText.slice(0, selectionStart).replace(/\D/g, "").length;

    const formatted = formatThousandDots(currentText);
    if (nativeValueDescriptor) {
      nativeValueDescriptor.set.call(input, formatted);
    } else {
      input.value = formatted;
    }

    let newCaretPos = 0;
    let countedDigits = 0;
    while (newCaretPos < formatted.length && countedDigits < digitsBeforeCaret) {
      if (/\d/.test(formatted[newCaretPos])) {
        countedDigits++;
      }
      newCaretPos++;
    }
    input.setSelectionRange(newCaretPos, newCaretPos);
  });
}

function isCurrencyInputCandidate(el) {
  if (!(el instanceof HTMLInputElement)) return false;
  if (el.hasAttribute("data-currency-input")) return true;
  if (el.type !== "number") return false;

  const signature = `${el.id} ${el.name} ${el.placeholder}`.toLowerCase();
  const isMoneyField =
    /(amount|nominal|biaya|iuran|tarif|saldo|harga|rupiah|bayar|tagihan|kas)/.test(signature) ||
    el.step === "500" ||
    el.step === "1000" ||
    el.min === "1000";

  const isExcludedField = /(nim|phone|hp|telp|rekening|account|year|tahun|month|bulan|day|hari)/.test(signature);

  return isMoneyField && !isExcludedField;
}

/**
 * Otomatis memformat semua input nominal uang pada halaman & modal yang muncul dinamis
 */
export function initAutoCurrencyInputs(root = document) {
  const scan = (container) => {
    if (!container || !container.querySelectorAll) return;
    if (isCurrencyInputCandidate(container)) {
      attachCurrencyFormatter(container);
    }
    container.querySelectorAll("input").forEach((input) => {
      if (isCurrencyInputCandidate(input)) {
        attachCurrencyFormatter(input);
      }
    });
  };

  scan(root);

  if (typeof MutationObserver !== "undefined" && document.body && !document.body.dataset.currencyObserverActive) {
    document.body.dataset.currencyObserverActive = "true";
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            scan(node);
          }
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

// Otomatis jalankan saat module di-import
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initAutoCurrencyInputs(document.body));
  } else {
    initAutoCurrencyInputs(document.body);
  }
}
