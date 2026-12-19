import React from 'react';
import InquiryForm, { type InquiryField } from '../forms/InquiryForm';
import { sendUniversityInquiry } from '../../services/notifications';
import { sendUniversityInquiryEmail } from '../../services/email';
import { syncToGoogleSheet } from '../../services/googleSheets';

const FIELDS: InquiryField[] = [
    { id: 'institution', label: 'Institution Name', type: 'text', autoComplete: 'organization', missingMessage: 'Please provide your institution name.' },
    { id: 'name', label: 'Your Name', type: 'text', autoComplete: 'name', missingMessage: 'Please provide your name.' },
    {
        id: 'email', label: 'Email', type: 'email', autoComplete: 'email', wide: true,
        missingMessage: 'An email is required so we can reach you.',
        invalidMessage: 'Please enter a valid email address (e.g., name@institution.edu).',
    },
    {
        id: 'message', label: 'Tell Us About Your Interest', type: 'textarea', wide: true,
        placeholder: "Share your institution's goals, student population, or questions about the program.",
        missingMessage: 'Please tell us about your interest in partnering.',
    },
];

const UniversityForm: React.FC = () => (
    <InquiryForm
        heading="Get in Touch"
        intro="Interested in partnering with AI Leaders? Tell us about your institution and we'll schedule a conversation."
        fields={FIELDS}
        submitLabel="Submit Inquiry"
        recaptchaAction="university_inquiry"
        successHeading="Thanks — We'll Be in Touch"
        successMessage="We've received your inquiry and will reach out shortly to discuss partnership opportunities."
        onSubmit={(v) => {
            const data = { institution: v.institution, name: v.name, email: v.email, message: v.message };
            return Promise.all([
                sendUniversityInquiry(data),
                sendUniversityInquiryEmail(data),
                syncToGoogleSheet({ email: data.email, firstName: data.name, affiliation: data.institution, response: data.message }),
            ]);
        }}
    />
);

export default UniversityForm;
