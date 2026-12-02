// =============================================================================
// PAYSTACK LIVE CONFIGURATION
// =============================================================================
const PAYSTACK_CONFIG = {
  publicKey: "pk_live_59f7287eb64e556133bc6a9bf36b481c11dc40ba",
  amountNaira: 1000, // ₦1,000 single-page training fee
  currency: "NGN",
  trainingTitle: "Foundable Practical Training"
};

// =============================================================================
// ACCESSIBLE FORM VALIDATION (:user-invalid ARIA SYNC + FALLBACK)
// =============================================================================
const initAccessibleValidation = (form) => {
  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);

  let announceTimer;
  let announcedField;

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const isFieldInvalid = (el) => {
    if (supportsUserInvalid) return el.matches(":user-invalid");
    return el.classList.contains("user-invalid-fallback");
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.("input, select, textarea") || !el.dataset.error) return;
    const invalid = isFieldInvalid(el);
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  form.querySelectorAll("input[data-error]").forEach((el) => {
    el.setAttribute("aria-invalid", "false");
  });

  if (!supportsUserInvalid) {
    const updateFallback = (input, announce = false) => {
      const valid = input.validity.valid;
      input.classList.toggle("user-invalid-fallback", !valid);
      input.classList.toggle("user-valid-fallback", valid);
      syncAria(input, announce);
    };

    form.addEventListener("input", (e) => {
      const input = e.target;
      if (!input.checkValidity) return;
      const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      dirtyState.set(input, state);
      if (state.hasBlurred) updateFallback(input);
    });

    form.addEventListener(
      "blur",
      (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        dirtyState.set(input, state);
        if (state.hasInteracted) updateFallback(input, true);
      },
      true
    );

    form.addEventListener(
      "invalid",
      (e) => {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
        announced.add(e.target);
        updateFallback(e.target);
      },
      true
    );
  } else {
    form.addEventListener("blur", (e) => syncAria(e.target, true), true);
    form.addEventListener("input", (e) => {
      if (e.target.hasAttribute("aria-invalid")) syncAria(e.target);
    });
    form.addEventListener(
      "invalid",
      (e) => {
        announced.add(e.target);
        syncAria(e.target);
      },
      true
    );
  }

  return {
    forceValidateAll() {
      const fields = [...form.querySelectorAll("input[data-error]")];
      let firstInvalid = null;
      for (const field of fields) {
        if (!field.checkValidity()) {
          if (!firstInvalid) firstInvalid = field;
        }
      }
      if (firstInvalid) {
        firstInvalid.focus();
        return false;
      }
      return true;
    },
    resetValidation() {
      form.querySelectorAll("input[data-error]").forEach((el) => {
        dirtyState.delete(el);
        el.classList.remove("user-invalid-fallback", "user-valid-fallback");
        syncAria(el);
      });
    }
  };
};

// =============================================================================
// LIVE PAYSTACK CHECKOUT
// =============================================================================
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("payment-form");
  const payButton = document.getElementById("pay-button");
  const formStatus = document.getElementById("form-status");
  const formView = document.getElementById("form-view");
  const receiptView = document.getElementById("receipt-view");

  const validation = initAccessibleValidation(form);

  const generateReference = () =>
    `FND-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const resetButton = () => {
    payButton.disabled = false;
    payButton.textContent = `Pay ₦${PAYSTACK_CONFIG.amountNaira.toLocaleString()} with Paystack`;
  };

  const showReceipt = ({ reference, fullName, email }) => {
    document.getElementById("receipt-amount").textContent =
      `₦${PAYSTACK_CONFIG.amountNaira.toLocaleString()}.00 ${PAYSTACK_CONFIG.currency}`;
    document.getElementById("receipt-status").textContent = "Paid ✓";
    document.getElementById("receipt-ref").textContent = reference;
    document.getElementById("receipt-name").textContent = fullName;
    document.getElementById("receipt-email").textContent = email;
    document.getElementById("receipt-date").textContent = new Date().toLocaleString();

    formView.hidden = true;
    receiptView.hidden = false;
    receiptView.focus();
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validation.forceValidateAll()) {
      formStatus.textContent = "Please fix the highlighted fields above.";
      return;
    }

    if (typeof window.PaystackPop === "undefined") {
      formStatus.textContent =
        "Could not load Paystack checkout. Please check your internet connection and refresh.";
      return;
    }

    const fullName = document.getElementById("full-name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const reference = generateReference();

    payButton.disabled = true;
    payButton.textContent = "Opening Paystack...";
    formStatus.textContent = "";

    const handler = window.PaystackPop.setup({
      key: PAYSTACK_CONFIG.publicKey,
      email,
      amount: PAYSTACK_CONFIG.amountNaira * 100, // ₦1,000 in kobo (100000)
      currency: PAYSTACK_CONFIG.currency,
      ref: reference,
      metadata: {
        custom_fields: [
          {
            display_name: "Full Name",
            variable_name: "full_name",
            value: fullName
          },
          {
            display_name: "Phone Number",
            variable_name: "phone",
            value: phone
          },
          {
            display_name: "Training",
            variable_name: "training_title",
            value: PAYSTACK_CONFIG.trainingTitle
          }
        ]
      },
      callback(response) {
        resetButton();
        showReceipt({
          reference: response.reference,
          fullName,
          email
        });
      },
      onClose() {
        resetButton();
        formStatus.textContent = "Payment window was closed before completing.";
      }
    });

    handler.openIframe();
  });

  document.getElementById("print-receipt-btn").addEventListener("click", () => {
    window.print();
  });

  document.getElementById("reset-form-btn").addEventListener("click", () => {
    form.reset();
    validation.resetValidation();
    formStatus.textContent = "";
    receiptView.hidden = true;
    formView.hidden = false;
    document.getElementById("full-name").focus();
  });
});
