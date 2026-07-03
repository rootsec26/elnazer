import { Languages } from "lucide-react";

export const SUBJECT_ICONS: {
    [key: string]: React.ComponentType<{ className?: string }>;
} = {
    "English": Languages,
};

export const PREDEFINED_SUBJECTS = [
    { id: "1", name: "English" },
];
