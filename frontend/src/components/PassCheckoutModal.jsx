import { useEffect, useMemo, useState } from "react";

import paymentQr from "../assets/payment-qr.png";

import {
    createPassProofUploadSignature,
    uploadPaymentProof,
    placePassOrder,
} from "../lib/authApi";

import "./passCheckout.css";

const ACCEPTED_PROOF_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "application/pdf",
];

const MAX_PROOF_MB = 10;

/* Must match EVENTS_PARTICIPATED_OPTIONS in backend
   config/passCatalogue.js — the server rejects anything outside this list. */
const EVENTS_PARTICIPATED_OPTIONS = ["1", "2", "3+"];

const AADHAAR_DIGITS = 12;

const GENDER_OPTIONS = [
    { value: "MALE", label: "Male" },
    { value: "FEMALE", label: "Female" },
    { value: "OTHER", label: "Other" },
];

/**
 * Grows or shrinks the member list to `count` entries, keeping whatever
 * has already been typed.
 *
 * Preserving existing rows matters: someone who fills in six names and
 * then nudges the count to seven should not lose the six.
 */
const resizeMembers = (members, count) => {
    const next = members.slice(0, count);

    while (next.length < count) {
        next.push({ name: "", gender: "" });
    }

    return next;
};

/**
 * Checkout for a fest pass.
 *
 * Deliberately its own dialog rather than a reuse of the merch payment
 * popup: this form has a variable-length member list, which is a
 * different shape from a fixed item/size/quantity summary. It follows the
 * same three-step flow though - sign, upload straight to Cloudinary, then
 * book - so the file never passes through our server.
 */
export default function PassCheckoutModal({
    isOpen,
    onClose,
    pass,
    initialBand,
    buyerName,
}) {
    const [memberCount, setMemberCount] = useState(1);
    const [members, setMembers] = useState([{ name: "", gender: "" }]);
    const [aadhaar, setAadhaar] = useState("");
    const [proofFile, setProofFile] = useState(null);
    /* Optional, so it starts blank. Mandatory `eventsParticipated` also
       starts blank rather than defaulting to "0" — a pre-selected answer
       would be recorded as a real response from someone who never looked
       at the field. */
    const [referralCode, setReferralCode] = useState("");
    const [eventsParticipated, setEventsParticipated] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [bookedPass, setBookedPass] = useState(null);

    const isComposite = pass?.family === "COMPOSITE";

    /*
     * For a composite pass the buyer already chose a band on the card, so
     * checkout offers only the head counts inside it - click "5-7" and you
     * pick 5, 6 or 7. That way the per-person price they were shown is
     * always the price they pay, and the "your price changed" state cannot
     * happen at all.
     *
     * This is a UI affordance only. The server re-derives both the band
     * and the rate from the count, so nothing here is load-bearing for
     * correctness.
     */
    const activeBand = useMemo(() => {
        if (!isComposite) {
            return null;
        }

        return (
            pass.bands?.find((band) => band.band === initialBand) ||
            pass.bands?.[0] ||
            null
        );
    }, [isComposite, pass, initialBand]);

    const allowedCounts = useMemo(() => {
        if (isComposite) {
            return activeBand?.counts || [1];
        }

        // Day passes have a flat rate, so any size up to the cap is fine
        // and no price surprise is possible.
        const max = pass?.maxMembers || 10;

        return Array.from({ length: max }, (unused, i) => i + 1);
    }, [isComposite, activeBand, pass]);

    const pricePerPerson = isComposite
        ? activeBand?.pricePerPerson || 0
        : pass?.pricePerPerson || 0;

    const total = pricePerPerson * memberCount;

    /* Reset whenever a different pass is opened, so yesterday's half-typed
       member list does not bleed into a new purchase. */
    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const first = allowedCounts[0] || 1;

        setMemberCount(first);
        setMembers(
            resizeMembers([{ name: buyerName || "", gender: "" }], first)
        );
        setAadhaar("");
        setProofFile(null);
        setReferralCode("");
        setEventsParticipated("");
        setError("");
        setIsSubmitting(false);
        setBookedPass(null);
        // allowedCounts is derived from pass + band, both in the deps.
    }, [isOpen, pass?.passId, initialBand, buyerName, allowedCounts]);

    // Escape closes, which is the one keyboard affordance people expect
    // from a dialog and cost nothing to add.
    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const onKeyDown = (event) => {
            if (event.key === "Escape" && !isSubmitting) {
                onClose();
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, isSubmitting, onClose]);

    if (!pass) {
        return null;
    }

    const changeCount = (next) => {
        setMemberCount(next);
        setMembers((current) => resizeMembers(current, next));
    };

    const updateMember = (index, field, value) => {
        setMembers((current) =>
            current.map((member, i) =>
                i === index ? { ...member, [field]: value } : member
            )
        );
    };

    /*
     * Keeps the field as "1234 5678 9012" while typing: non-digits are
     * dropped, the length is capped at twelve, and a space is inserted
     * every four. Grouping matters because people read the number off a
     * physical card that is printed in groups of four, and an ungrouped
     * run of twelve digits is genuinely hard to check.
     */
    const handleAadhaarChange = (event) => {
        const digits = event.target.value
            .replace(/\D/g, "")
            .slice(0, AADHAAR_DIGITS);

        setAadhaar(digits.replace(/(\d{4})(?=\d)/g, "$1 "));
    };

    const aadhaarDigits = aadhaar.replace(/\D/g, "");

    const handleProofFileChange = (event) => {
        const file = event.target.files?.[0] || null;

        setError("");

        if (!file) {
            setProofFile(null);
            return;
        }

        /* Checked here only to save the buyer a pointless upload - the
           server re-checks against Cloudinary's own metadata afterwards. */
        if (!ACCEPTED_PROOF_TYPES.includes(file.type)) {
            setProofFile(null);
            setError(
                "Attach a JPG, PNG, WEBP, HEIC or PDF of your payment."
            );
            return;
        }

        if (file.size > MAX_PROOF_MB * 1024 * 1024) {
            setProofFile(null);
            setError(`Screenshot must be under ${MAX_PROOF_MB}MB.`);
            return;
        }

        setProofFile(file);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (isSubmitting) return;

        setError("");

        /* Checked before spending an upload. The server validates all of
           this again and is the actual authority; this is just so the
           buyer is not told "member 4 needs a gender" only after their
           screenshot has gone up. */
        const incomplete = members.findIndex(
            (member) => !member.name.trim() || !member.gender
        );

        if (incomplete !== -1) {
            setError(
                `Enter a name and gender for member ${incomplete + 1}.`
            );
            return;
        }

        /* Only the digit count is checked here. The server also verifies
           the Verhoeff check digit, which catches a transposition this
           cannot - but doing that here would mean duplicating the
           algorithm's lookup tables in the bundle for a case the server
           already reports clearly. */
        if (aadhaarDigits.length !== AADHAAR_DIGITS) {
            setError(
                `Enter the booker's ${AADHAAR_DIGITS}-digit Aadhaar number.`
            );
            return;
        }

        if (!proofFile) {
            setError("Attach a screenshot of your payment.");
            return;
        }

        /* Checked before the upload starts, so a missing answer does not
           cost the buyer a wasted Cloudinary upload before the server
           rejects the order. */
        if (!eventsParticipated) {
            setError(
                "Select how many events you have participated in."
            );
            return;
        }

        setIsSubmitting(true);

        try {
            const signatureResponse =
                await createPassProofUploadSignature();

            const signature = signatureResponse.data;

            await uploadPaymentProof(signature, proofFile);

            /* No price and no band sent: the server derives both from
               memberCount. No paymentReference either - the screenshot is
               the proof, and its content hash is what prevents reuse. */
            const response = await placePassOrder({
                passId: pass.passId,
                memberCount,
                members: members.map((member) => ({
                    name: member.name.trim(),
                    gender: member.gender,
                })),
                aadhaar: aadhaarDigits,
                proofPublicId: signature.publicId,
                referralCode,
                eventsParticipated,
            });

            setBookedPass(response.data);
        } catch (err) {
            setError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleOverlayClose = () => {
        if (isSubmitting) return;
        onClose();
    };

    return (
        <div
            className={`ps-pay-overlay ${isOpen ? "show" : ""}`}
            onClick={handleOverlayClose}
            aria-hidden={!isOpen}
        >
            <section
                className="ps-pay-dialog"
                role="dialog"
                aria-modal="true"
                aria-label="Complete your pass payment"
                onClick={(event) => event.stopPropagation()}
            >
                <header className="ps-pay-head">
                    <h2>
                        {bookedPass ? "PASS BOOKED" : "COMPLETE PAYMENT"}
                    </h2>

                    <button
                        type="button"
                        className="ps-pay-close"
                        onClick={handleOverlayClose}
                        aria-label="Close payment"
                    >
                        ×
                    </button>
                </header>

                {bookedPass ? (
                    /* Booked but NOT verified - saying "confirmed" would be
                       wrong, an organiser still has to check the payment. */
                    <div className="ps-pay-body">
                        <p className="ps-pay-note">
                            Your pass code is{" "}
                            <strong>{bookedPass.passCode}</strong>. We&apos;ll
                            verify your payment and confirm by email. Show this
                            code at the gate — the member names will be checked
                            before wristbands are handed out.
                        </p>

                        <dl className="ps-pay-summary">
                            <div>
                                <dt>Pass</dt>
                                <dd>{bookedPass.pass?.label}</dd>
                            </div>
                            <div>
                                <dt>Members</dt>
                                <dd>{bookedPass.memberCount}</dd>
                            </div>
                            <div>
                                <dt>Amount</dt>
                                <dd>₹{bookedPass.totalAmount}/-</dd>
                            </div>
                            <div>
                                <dt>Verification</dt>
                                <dd>{bookedPass.paymentStatus}</dd>
                            </div>
                        </dl>

                        <ol className="ps-pay-booked-members">
                            {bookedPass.members?.map((member, index) => (
                                <li key={`${member.name}-${index}`}>
                                    {member.name}
                                </li>
                            ))}
                        </ol>

                        <button
                            type="button"
                            className="ps-pay-submit"
                            onClick={onClose}
                        >
                            DONE
                        </button>
                    </div>
                ) : (
                    <form className="ps-pay-body" onSubmit={handleSubmit}>
                        <div className="ps-pay-row">
                            <div className="ps-pay-qr">
                                <img
                                    src={paymentQr}
                                    alt="Scan this UPI QR code to pay"
                                />
                            </div>

                            <div className="ps-pay-count">
                                <label htmlFor="pass-member-count" className="ps-pay-label">
                                    Number of members
                                </label>

                                <div className="ps-pay-count-options" role="radiogroup" aria-labelledby="pass-member-count">
                                    {allowedCounts.map((count) => (
                                        <button
                                            key={count}
                                            type="button"
                                            className={`ps-pay-count-btn ${
                                                memberCount === count
                                                    ? "is-active"
                                                    : ""
                                            }`}
                                            onClick={() => changeCount(count)}
                                            role="radio"
                                            aria-checked={memberCount === count}
                                            aria-label={`${count} member${count === 1 ? '' : 's'}`}
                                        >
                                            {count}
                                        </button>
                                    ))}
                                </div>

                                {isComposite && activeBand && (
                                    <span className="ps-pay-count-cap">
                                        {activeBand.band} group rate — ₹
                                        {activeBand.pricePerPerson} per person
                                    </span>
                                )}
                            </div>
                        </div>

                        <p className="ps-pay-amount">
                            Scan &amp; pay <strong>₹{total}/-</strong>
                        </p>

                        <dl className="ps-pay-summary">
                            <div>
                                <dt>Pass</dt>
                                <dd>{pass.label}</dd>
                            </div>
                            <div>
                                <dt>Per person</dt>
                                <dd>₹{pricePerPerson}/-</dd>
                            </div>
                            <div>
                                <dt>Stay</dt>
                                <dd>
                                    {pass.includesStay
                                        ? `${pass.nights} night${
                                              pass.nights === 1 ? "" : "s"
                                          }`
                                        : "Not included"}
                                </dd>
                            </div>
                        </dl>

                        {pass.includesStay && (
                            <p className="ps-pay-hint">
                                Stay is a mattress in a common hall, not a
                                private room.
                            </p>
                        )}

                        <div className="ps-pay-field">
                            <span className="ps-pay-label">
                                Member details
                            </span>

                            <div className="ps-pay-members">
                                {members.map((member, index) => (
                                    <div
                                        className="ps-pay-member"
                                        key={`member-${index}`}
                                    >
                                        <span className="ps-pay-member-no">
                                            {index + 1}
                                        </span>

                                        <input
                                            type="text"
                                            value={member.name}
                                            onChange={(e) =>
                                                updateMember(
                                                    index,
                                                    "name",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Full name"
                                            maxLength={80}
                                            aria-label={`Name of member ${
                                                index + 1
                                            }`}
                                            required
                                        />

                                        <select
                                            value={member.gender}
                                            onChange={(e) =>
                                                updateMember(
                                                    index,
                                                    "gender",
                                                    e.target.value
                                                )
                                            }
                                            aria-label={`Gender of member ${
                                                index + 1
                                            }`}
                                            required
                                        >
                                            <option value="">Gender</option>
                                            {GENDER_OPTIONS.map((option) => (
                                                <option
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ))}
                            </div>

                            <p className="ps-pay-hint">
                                Everyone listed should arrive together. Groups
                                of more than {pass.maxMembers || 10} need a
                                second booking.
                            </p>
                        </div>

                        {/* One Aadhaar per booking, for whoever is booking -
                            not one per member. It is the single government
                            ID organisers check at the gate. */}
                        <div className="ps-pay-field">
                            <label htmlFor="pass-aadhaar" className="ps-pay-label">
                                Aadhaar number
                            </label>

                            <input
                                id="pass-aadhaar"
                                type="text"
                                value={aadhaar}
                                onChange={handleAadhaarChange}
                                /* inputMode over type="number": a number
                                   spinner on a 12-digit value is useless and
                                   Safari strips leading zeroes. */
                                inputMode="numeric"
                                autoComplete="off"
                                placeholder="1234 5678 9012"
                                className="ps-pay-input"
                                required
                            />

                            <p className="ps-pay-hint">
                                Yours, as the person booking. Carry this card
                                to the gate — it is checked against the pass
                                before wristbands are handed out.
                            </p>
                        </div>

                        <div className="ps-pay-field">
                            <label htmlFor="pass-payment-proof" className="ps-pay-label">
                                Payment screenshot
                            </label>

                            <input
                                id="pass-payment-proof"
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                                onChange={handleProofFileChange}
                                className="ps-pay-file"
                                required
                                aria-label="Upload payment screenshot"
                            />

                            {proofFile && (
                                <p className="ps-pay-hint">
                                    Attached: {proofFile.name}
                                </p>
                            )}
                        </div>

                        {/* Mandatory. `required` on a select whose first option
                            has an empty value is what makes the browser block
                            submission until something is chosen. */}
                        <div className="ps-pay-field">
                            <label htmlFor="pass-events-participated" className="ps-pay-label">
                                Events participated in
                            </label>

                            <select
                                id="pass-events-participated"
                                className="ps-pay-select"
                                value={eventsParticipated}
                                onChange={(e) =>
                                    setEventsParticipated(e.target.value)
                                }
                                required
                            >
                                <option value="">Select an option</option>
                                {EVENTS_PARTICIPATED_OPTIONS.map((option) => (
                                    <option key={option} value={option}>
                                        {option === "3+" ? "3 or more" : option}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="ps-pay-field">
                            <label htmlFor="pass-referral-code" className="ps-pay-label">
                                Referral code <em>(optional)</em>
                            </label>

                            <input
                                id="pass-referral-code"
                                type="text"
                                className="ps-pay-input"
                                placeholder="Campus ambassador code, if you have one"
                                value={referralCode}
                                onChange={(e) =>
                                    setReferralCode(e.target.value)
                                }
                                maxLength={40}
                            />
                        </div>

                        {error && <p className="ps-pay-error">{error}</p>}

                        <button
                            type="submit"
                            className="ps-pay-submit"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? "SUBMITTING..." : "BOOK PASS"}
                        </button>
                    </form>
                )}
            </section>
        </div>
    );
}
