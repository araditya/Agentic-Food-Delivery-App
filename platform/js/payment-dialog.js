// The simulated payment and order confirmation dialog. The page's own Pay button and the
// assistant's place_order action both open it, so the visitor approves every order the
// same way. It shows each restaurant's items and bill, the address, the payment method
// and, for UPI and card, asks for the test OTP. It never accepts a real OTP or PIN: the
// only code it takes is TEST_OTP, and what the visitor types here never reaches the
// assistant or the AI model.
import { TEST_OTP } from "./data.js";

/**
 * Builds the confirmation dialog from plain data and reports the visitor's answer.
 */
export class PaymentDialog {
  /**
   * Build the readable details of a checkout check, for the dialog and for tests.
   *
   * :param check: A successful OrderStore.checkOrder() result.
   * :return: Details by label.
   */
  static details(check) {
    const details = {};
    for (const group of check.cart.restaurants) {
      const items = group.lines.map((line) => `${line.quantity} × ${line.name} (${line.lineTotal})`).join(", ");
      const extras = [`Items ${group.bill.itemTotal}`];
      if (group.bill.offer) {
        extras.push(group.bill.freeItem ? `free ${group.bill.freeItem}` : `offer −${group.bill.discount}`);
      }
      extras.push(`packaging ${group.bill.packaging}`, `delivery ${group.bill.deliveryFee}`, `GST ${group.bill.gst}`);
      details[`${group.restaurant} (${group.area})`] = `${items}. ${extras.join(", ")}. Order total ${group.bill.total}.`;
    }
    details["Platform fee"] = check.cart.platformFee;
    details["To pay"] = check.cart.grandTotal;
    details["Deliver to"] = `${check.address.line}, ${check.address.area} ${check.address.pincode}`;
    details["Payment"] = check.payment.label;
    return details;
  }

  /**
   * Open the dialog. It resolves true only when the visitor presses the confirm button,
   * with the test OTP entered when the payment method needs one.
   *
   * :param content: {title, sentence, confirm, decline, details, exact, needsOtp}.
   * :param resolve: Receives true or false.
   */
  static open(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review payment-dialog";
    dialog.setAttribute("aria-labelledby", "payment-dialog-title");
    const heading = document.createElement("h2");
    heading.id = "payment-dialog-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter pays nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const entries = Object.entries(content.details || {});
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact || "";
    exact.append(exactLabel, exactText);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }
    let otpInput = null;
    const otpError = document.createElement("p");
    otpError.className = "payment-error";
    otpError.setAttribute("role", "alert");
    if (content.needsOtp) {
      const label = document.createElement("label");
      label.textContent = `Test OTP (this demo accepts only ${TEST_OTP}; never type a real OTP or PIN here)`;
      otpInput = document.createElement("input");
      otpInput.className = "payment-otp";
      otpInput.setAttribute("inputmode", "numeric");
      otpInput.setAttribute("autocomplete", "off");
      otpInput.setAttribute("maxlength", "6");
      label.append(otpInput);
      dialog.append(label, otpError);
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", PaymentDialog.confirm.bind(null, dialog, otpInput, otpError));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", PaymentDialog.finish.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Confirm when no OTP is needed or the test OTP is right; otherwise say so and stay open.
   *
   * :param dialog: The dialog.
   * :param otpInput: The OTP field, or null.
   * :param otpError: Where to show a wrong OTP.
   */
  static confirm(dialog, otpInput, otpError) {
    if (otpInput && String(otpInput.value || "").trim() !== TEST_OTP) {
      otpError.textContent = `That is not the test OTP. Enter ${TEST_OTP}.`;
      otpInput.focus();
      return;
    }
    dialog.close("confirm");
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor confirmed.
   */
  static finish(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }
}
