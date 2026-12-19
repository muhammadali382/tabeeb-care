import Link from "next/link";
export default function Privacy() {
  return (
    <article className="stack panel max-w-3xl mx-auto leading-relaxed">
      <h1 className="headline">How TabeebCare uses your information</h1>
      <p>
        This build is for testing. Use fictional records until the operator completes clinical,
        privacy and security reviews.
      </p>
      <h2 className="font-bold">Your records</h2>
      <p>
        The application stores account details, family profiles, appointments, visit messages,
        shared health information, signed notes, prescriptions, reminders, AI history and payment
        records in its database. Uploaded files in My documents remain there after the visit. File
        downloads and account actions can appear in activity logs.
      </p>
      <h2 className="font-bold">What you share</h2>
      <p>
        Your doctor sees the reason for the visit. At booking, you can include a snapshot of your
        profile and a document. The snapshot stays with a completed visit. Access to the attached
        file ends when the booking closes. A downloaded copy may remain with the recipient. Updating
        your profile does not rewrite past visits.
      </p>
      <p>
        Approved doctor profiles, registration numbers, fees, available times and moderated ratings
        appear in search. Administrators review registrations, account details, feedback and
        activity logs. Keep private details out of reviews.
      </p>
      <h2 className="font-bold">Optional services</h2>
      <p>
        For AI tools, Groq receives the content you submit and relevant profile details. Image
        scanning runs on the application server. AI analysis sends the extracted text to Groq.
        Dictation uses Groq or your browser’s speech service. Remove identifiers where possible. A
        doctor can request an AI summary of your visit reason only if you opt in at booking.
      </p>
      <p>
        When enabled, the email service receives your address and a one-time link. Hosted checkout
        receives a visit identifier and amount. Video opens a separate provider. Check the
        practice’s arrangements before using external services.
      </p>
      <h2 className="font-bold">Managing your data</h2>
      <p>
        Use your{" "}
        <Link className="underline" href="/dashboard">
          dashboard
        </Link>{" "}
        to update your profile, download documents and export AI history. The app uses a session
        cookie and remembers language and notice preferences in your browser. Sign out on shared
        devices. Ask the operator about retention and deletion before entering personal information.
      </p>
    </article>
  );
}
