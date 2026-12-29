/**
 * Text of the Terms of Use and Privacy Policy pages.
 * DRAFT written for the student project: have it reviewed by the team and the
 * supervisor before a public release. Edit the wording here; the screens only display it.
 */

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type LegalDocument = {
  title: string;
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
};

const CONTACT_EMAIL = 'safevoice57@gmail.com';

export const TERMS: LegalDocument = {
  title: 'Terms of Use',
  lastUpdated: '21 December 2026',
  intro:
    'These terms explain how SafeVoice works and what we expect from everyone who uses it. By creating an account, you agree to them.',
  sections: [
    {
      heading: '1. What SafeVoice is',
      paragraphs: [
        'SafeVoice is a community safety app for Cameroon. It lets members share alerts and reports about gender-based violence, kidnapping and other dangers near their area, and support each other.',
        'SafeVoice is developed by students of Institut Universitaire Saint Jean (Yaoundé) as part of the course INP3286, Conception and Development of Mobile Applications.',
      ],
    },
    {
      heading: '2. SafeVoice is not an emergency service',
      paragraphs: [
        'SafeVoice does not replace the emergency services and cannot promise that someone will come to help. If you or someone else is in immediate danger, call:',
      ],
      bullets: ['Police: 117', 'Fire brigade: 118', 'Ambulance (SAMU): 119'],
    },
    {
      heading: '3. Who can use SafeVoice',
      bullets: [
        'You must be at least 18 years old, or use SafeVoice with the permission of a parent or guardian.',
        'You need a valid email address that you can open, to receive your verification code.',
        'You may only have one personal account.',
      ],
    },
    {
      heading: '4. Your account',
      bullets: [
        'Give true information when you sign up: your name, email, phone number and area.',
        'Keep your password secret. SafeVoice staff will never ask you for it, or for your verification code.',
        'You are responsible for what is done with your account. If you think someone else used it, change your password and contact us.',
      ],
    },
    {
      heading: '5. Community rules',
      paragraphs: ['To keep SafeVoice safe and trustworthy, you agree not to:'],
      bullets: [
        'post false reports or alerts on purpose;',
        'threaten, harass, insult or blame anyone, including victims and survivors;',
        "share another person's private details (address, phone number, photos) without their consent;",
        'post hateful, violent or sexual content;',
        'pretend to be another person, a police officer or an official;',
        'try to break, overload or misuse the app or its servers.',
      ],
    },
    {
      heading: '6. What you post',
      paragraphs: [
        'You keep the rights to the posts, photos, videos and comments you share. You allow SafeVoice to show them to other members inside the app, so the community can stay informed.',
        'Only post what you are allowed to share. Think about the safety and privacy of the people involved before posting.',
      ],
    },
    {
      heading: '7. Moderation',
      bullets: [
        'Members can report a post that breaks these rules.',
        'SafeVoice administrators review reported posts and may remove them.',
        'Administrators may deactivate an account that seriously or repeatedly breaks these rules.',
        'Every administrator action is recorded, and other administrators can see it.',
      ],
    },
    {
      heading: '8. Limits',
      paragraphs: [
        'SafeVoice is provided as it is. We do our best to keep it available and accurate, but information shared by members is not checked before it appears, and the app may sometimes be unavailable.',
      ],
    },
    {
      heading: '9. Changes and contact',
      paragraphs: [
        'We may update these terms. When we make an important change, we will tell you in the app.',
        `Questions? Write to ${CONTACT_EMAIL}.`,
      ],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  lastUpdated: '21 December 2026',
  intro:
    'SafeVoice handles sensitive information. This policy explains what we collect, why, who can see it, and the rights you have under Cameroon’s Law No. 2024/017 of 23 December 2024 on personal data protection.',
  sections: [
    {
      heading: '1. Who is responsible',
      paragraphs: [
        `The SafeVoice project team (Institut Universitaire Saint Jean, Yaoundé) is responsible for your data. Contact: ${CONTACT_EMAIL}.`,
      ],
    },
    {
      heading: '2. What we collect',
      bullets: [
        'Your account details: full name, email address, phone number.',
        'Your area: your city and neighbourhood.',
        'Your password: it is handled by our sign-in provider and stored in a protected (hashed) form. Nobody at SafeVoice can read it.',
        'What you share in the app: posts, photos, videos, comments and messages, as those features become available.',
        'Basic security information: when your account was created, verified and signed in, and the role of your account.',
      ],
    },
    {
      heading: '3. What we do not collect',
      bullets: [
        'Your exact position. If you tap “Use my current location”, your phone uses its GPS once to find your city and neighbourhood. The position itself is never stored and never sent to SafeVoice: only the area names are.',
        'Your contacts, your other apps, or advertising tracking data.',
      ],
    },
    {
      heading: '4. Why we use your data',
      bullets: [
        'To create and protect your account, including sending your verification code by email.',
        'To show you posts and alerts near your area.',
        'To moderate the community and act on reported posts.',
        'To keep the app secure and to meet our legal obligations.',
      ],
      paragraphs: ['We never sell your data, and we do not use it for advertising.'],
    },
    {
      heading: '5. Who can see your data',
      bullets: [
        'Other members can see what you choose to post. They cannot see your email address or phone number.',
        'SafeVoice administrators can see account details when they need to, for moderation or security. Every administrator action is recorded.',
        'Our service providers process data only to run SafeVoice: Google Firebase (sign-in and database), Cloudinary (photos and videos) and Brevo (sending verification emails).',
        'Authorities, only when the law requires it.',
      ],
    },
    {
      heading: '6. Where your data is stored',
      paragraphs: [
        'Your data is stored with Google Firebase in data centres in Europe. It is sent between your phone and our servers through encrypted connections.',
        'Photos and videos are stored by Cloudinary, in data centres that can be outside Europe. Hidden data such as the place where a photo was taken is removed before it is stored.',
      ],
    },
    {
      heading: '7. How long we keep it',
      bullets: [
        'Verification codes are deleted as soon as they are used, and are only valid for 10 minutes.',
        'Your account details are kept while your account exists.',
        'When an account is deleted, its personal data is deleted or made anonymous, except records we must keep for a legal period to support possible investigations.',
      ],
    },
    {
      heading: '8. How we protect it',
      bullets: [
        'Encrypted connections between the app and our servers.',
        'Verification codes stored only in a protected (hashed) form, with a limited number of tries.',
        'Strict access rules: you can only read your own profile; only administrators can see more, and their actions are logged.',
        'Secret keys kept only on our servers, never inside the app.',
      ],
    },
    {
      heading: '9. Your rights',
      paragraphs: [
        'Under Law No. 2024/017, you can ask to see the data we hold about you, correct it, delete it, or object to how we use it.',
        'You can download your data or delete your account yourself, in Profile > Privacy and security. Deleting your account removes your profile and sign-in for good.',
        `For anything else, write to ${CONTACT_EMAIL} from the email address of your account. We will answer as soon as possible.`,
      ],
    },
    {
      heading: '10. Changes',
      paragraphs: [
        'We may update this policy. When we make an important change, we will tell you in the app. The date at the top shows the latest version.',
      ],
    },
  ],
};
