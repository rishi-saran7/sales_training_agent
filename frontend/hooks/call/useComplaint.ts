"use client";

import { useState } from "react";

import { API_BASE } from "@/lib/api";

export interface UseComplaintParams {
  authToken: string;
}

/** "Report Issue" modal state and submit handler. Moved verbatim from the inline JSX handlers in app/page.tsx. */
export function useComplaint({ authToken }: UseComplaintParams) {
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintSubject, setComplaintSubject] = useState("");
  const [complaintMessage, setComplaintMessage] = useState("");
  const [complaintSending, setComplaintSending] = useState(false);
  const [complaintSuccess, setComplaintSuccess] = useState("");
  const [complaintError, setComplaintError] = useState("");

  function openComplaintModal() {
    setShowComplaintModal(true);
    setComplaintSubject("");
    setComplaintMessage("");
    setComplaintSuccess("");
    setComplaintError("");
  }

  function closeComplaintModal() {
    setShowComplaintModal(false);
  }

  async function submitComplaint() {
    if (!complaintSubject.trim() || !complaintMessage.trim()) {
      setComplaintError("Subject and message are required.");
      return;
    }
    setComplaintSending(true);
    setComplaintError("");
    try {
      const res = await fetch(`${API_BASE}/api/complaints`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ subject: complaintSubject.trim(), message: complaintMessage.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      setComplaintSuccess("Complaint submitted successfully!");
      setComplaintSubject("");
      setComplaintMessage("");
      setTimeout(() => setShowComplaintModal(false), 1500);
    } catch {
      setComplaintError("Failed to submit complaint. Please try again.");
    } finally {
      setComplaintSending(false);
    }
  }

  return {
    showComplaintModal,
    complaintSubject,
    setComplaintSubject,
    complaintMessage,
    setComplaintMessage,
    complaintSending,
    complaintSuccess,
    complaintError,
    openComplaintModal,
    closeComplaintModal,
    submitComplaint,
  };
}
