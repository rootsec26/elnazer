import { Languages } from "lucide-react";

export const SUBJECT_ICONS: {
    [key: string]: React.ComponentType<{ className?: string }>;
} = {
    "English": Languages,
};

export const PREDEFINED_SUBJECTS = [
    { id: "1", name: "English" },
];

export const ENGLISH_SUBJECTS = [
    "English Grammar",
    "Vocabulary & Key Words",
    "Reading & Comprehension",
    "Translation & Skills",
    "Writing & Essay Guidelines",
    "Novel & Literature",
    "General English Skills",
    "Past Exams & Mock Tests",
];
