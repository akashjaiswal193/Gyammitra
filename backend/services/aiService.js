
import gemini, { GEMINI_MODEL } from "../config/gemini.js";

const wait = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms));

export const askAcademicQuestion = async ({
    question,
    subject = "General",
    academicLevel = "College student",
}) => {
    const prompt = `
You are GyanMitra AI, an academic learning assistant.

Explain topics in simple language.
Use examples wherever useful.
Break difficult concepts into smaller steps.
Do not invent facts or references.
Clearly mention uncertainty when necessary.

Subject: ${subject}
Academic Level: ${academicLevel}

Student Question: ${question}

Provide a clear explanation, important points,
a practical example and a short conclusion.
`;

    const maxRetries = 3;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            const response = await gemini.models.generateContent({
                model: GEMINI_MODEL,
                contents: prompt,
                config: {
                    temperature: 0.4,
                    maxOutputTokens: 1200,
                },
            });

            const answer = response.text?.trim();

            if (!answer) {
                throw new Error("Gemini returned an empty response");
            }

            return {
                answer,
                model: GEMINI_MODEL,
            };

        } catch (error) {
            const status = Number(error.status || error.code);

            if (status !== 503 || attempt === maxRetries) {
                throw error;
            }

            const delay = 1500 * (2 ** attempt);

            console.log(
                `Gemini temporarily unavailable. Retry ${attempt + 1}/${maxRetries} in ${delay}ms`
            );

            await wait(delay);
        }
    }

    throw new Error("AI service unavailable after retries");
};


export const generateAcademicStudyContent = async ({
    content,
    subject = "General",
    academicLevel = "College student",
    task = "summary",
}) => {
    const instructions = {
        summary: `
Create a clear and concise academic summary.
Include the main ideas, important concepts and key definitions.
Use headings and bullet points.
Preserve the meaning of the source material.
`,

        notes: `
Create detailed, exam-oriented study notes.
Include:
1. Topic introduction
2. Important definitions
3. Main concepts with explanations
4. Examples
5. Important points for revision
6. Five practice questions
Use clear headings and simple academic language.
`,
    };

    if (!instructions[task]) {
        throw new Error("Invalid academic task");
    }

    const prompt = `
You are GyanMitra AI, a college academic assistant.

Subject: ${subject}
Academic Level: ${academicLevel}

Your task:
${instructions[task]}

Use the following source material:

${content}

Do not invent facts or references.
If information is missing, clearly mention it.
`;

    const response = await gemini.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
            temperature: 0.3,
            maxOutputTokens: 1800,
        },
    });

    const result = response.text?.trim();

    if (!result) {
        throw new Error("Gemini returned an empty response");
    }

    return {
        result,
        model: GEMINI_MODEL,
    };
};


export const generateConversationReply = async ({
    messages,
    question,
    subject = "General",
}) => {
    // Convert stored messages into Gemini conversation format
    const history = messages.map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [
            {
                text: message.content,
            },
        ],
    }));

    // Add the latest student question
    history.push({
        role: "user",
        parts: [
            {
                text: question,
            },
        ],
    });

    const response = await gemini.models.generateContent({
        model: GEMINI_MODEL,
        contents: history,
        config: {
            systemInstruction: `
You are GyanMitra AI, an academic assistant for college students.

Help students understand academic concepts.
Use simple language and practical examples.
Remember the previous messages in the conversation.
Answer follow-up questions using the conversation context.
Use headings and bullet points when useful.
Do not invent facts or references.
Clearly state when you are uncertain.

Current academic subject: ${subject}
            `,
            temperature: 0.4,
            maxOutputTokens: 1500,
        },
    });

    const answer = response.text?.trim();

    if (!answer) {
        throw new Error("Gemini returned an empty response");
    }

    return {
        answer,
        model: GEMINI_MODEL,
    };
};
