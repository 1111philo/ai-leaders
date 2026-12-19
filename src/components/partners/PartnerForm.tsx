import React from 'react';
import InquiryForm, { type InquiryField } from '../forms/InquiryForm';
import { sendPartnerInquiry } from '../../services/notifications';
import { sendPartnerInquiryEmail } from '../../services/email';
import { syncToGoogleSheet } from '../../services/googleSheets';

const FIELDS: InquiryField[] = [
    { id: 'company', label: 'Company or Organization', type: 'text', autoComplete: 'organization', missingMessage: 'Please provide your company name.' },
    { id: 'name', label: 'Your Name', type: 'text', autoComplete: 'name', missingMessage: 'Please provide your name.' },
    {
        id: 'email', label: 'Work Email', type: 'email', autoComplete: 'email', wide: true,
        missingMessage: 'A work email is required so we can reach you.',
        invalidMessage: 'Please enter a valid email address (e.g., name@company.com).',
    },
    {
        id: 'technology', label: 'What Technology Do You Want Students Using?', type: 'textarea', wide: true,
        placeholder: 'Tell us about your technology, the campuses or communities you want to reach, and the timeline you have in mind.',
        missingMessage: 'Please tell us about the technology you want students to use.',
    },
];

const PartnerForm: React.FC = () => (
    <InquiryForm
        heading="Work With Us"
        intro="Let's get your technology in front of the next generation of AI leaders."
        fields={FIELDS}
        submitLabel="Get in Touch"
        recaptchaAction="partner_inquiry"
        successHeading="Thanks — We'll Be in Touch"
        successMessage="We've received your inquiry and will reach out shortly to talk through how to get your technology in front of students."
        onSubmit={(v) => {
            const data = { company: v.company, name: v.name, email: v.email, technology: v.technology };
            return Promise.all([
                sendPartnerInquiry(data),
                sendPartnerInquiryEmail(data),
                syncToGoogleSheet({ email: data.email, firstName: data.name, affiliation: data.company, response: data.technology }),
            ]);
        }}
    />
);

export default PartnerForm;
