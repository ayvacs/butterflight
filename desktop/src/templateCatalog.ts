export type DocumentTemplate = {
    id: string;
    label: string;
    description: string;
    file: string;
    defaultTitle: string;
};

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
    {
        id: "daily-journal",
        label: "Daily journal",
        description: "Morning check-in, gratitude, focus, and evening reflection.",
        file: "daily-journal.md",
        defaultTitle: "Daily Journal",
    },
    {
        id: "meeting-notes",
        label: "Meeting notes",
        description: "Agenda, discussion notes, decisions, and action items.",
        file: "meeting-notes.md",
        defaultTitle: "Meeting Notes",
    },
    {
        id: "blog-post",
        label: "Blog post",
        description: "Headline, hook, structured points, and call to action.",
        file: "blog-post.md",
        defaultTitle: "Blog Post",
    },
    {
        id: "essay",
        label: "Essay",
        description: "Central question, arguments, counterargument, and conclusion.",
        file: "essay.md",
        defaultTitle: "Essay",
    },
    {
        id: "project-plan",
        label: "Project plan",
        description: "Goal, scope, milestones, and open risks.",
        file: "project-plan.md",
        defaultTitle: "Project Plan",
    },
    {
        id: "creative-writing",
        label: "Creative writing",
        description: "Setting, POV, opening image, scene draft, and character notes.",
        file: "creative-writing.md",
        defaultTitle: "Creative Writing",
    },
];
