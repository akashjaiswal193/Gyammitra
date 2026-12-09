
import gemini, { GEMINI_MODEL } from "../config/gemini.js";

// Local fallback if Gemini is temporarily unavailable
const calculateLocalMatches = ({
    student,
    candidates,
    subject,
    goal,
    preferredMode,
}) => {
    const studentKeywords = [
        subject,
        goal,
        student.branch,
        ...(student.skills || []),
        ...(student.interests || []),
    ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

    const ranked = candidates.map((candidate, candidateKey) => {
        const mentorTerms = [
            candidate.headline,
            candidate.mentorBio,
            ...(candidate.expertise || []),
            ...(candidate.subjects || []),
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        const terms = [
            ...new Set(
                studentKeywords
                    .split(/[^a-z0-9]+/)
                    .filter((word) => word.length > 2)
            ),
        ];

        const matchedTerms = terms.filter((word) =>
            mentorTerms.includes(word)
        );

        const experienceBonus = Math.min(
            candidate.experienceYears || 0,
            10
        );

        const score = Math.min(
            99,
            40 + matchedTerms.length * 8 + experienceBonus
        );

        return {
            candidateKey,
            score,
            reason: matchedTerms.length
                ? `Expertise matches your interests in ${matchedTerms.slice(0, 4).join(", ")}.`
                : "This verified mentor is available in your college and may be suitable for your learning goals.",
        };
    });

    return ranked
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
};

// AI-based mentor ranking
export const rankMentorCandidates = async ({
    student,
    candidates,
    subject,
    goal,
    preferredMode,
}) => {
    const fallback = calculateLocalMatches({
        student,
        candidates,
        subject,
        goal,
        preferredMode,
    });

    try {
        // Send anonymous academic information, not user identities
        const candidateData = candidates.map((candidate, index) => ({
            candidateKey: index,
            headline: candidate.headline,
            expertise: candidate.expertise,
            subjects: candidate.subjects,
            experienceYears: candidate.experienceYears,
            qualifications: (candidate.qualifications || []).map(
                (qualification) => qualification.title
            ),
            mentorshipMode: candidate.mentorshipMode,
        }));

        const prompt = `
You are GyanMitra's AI mentor-matching assistant.

Your job is to rank eligible mentors for a college student.

STUDENT INFORMATION:
${JSON.stringify({
    branch: student.branch,
    year: student.year,
    skills: student.skills || [],
    interests: student.interests || [],
    requestedSubject: subject,
    learningGoal: goal,
    preferredMode,
})}

AVAILABLE MENTORS:
${JSON.stringify(candidateData)}

RULES:
1. Recommend only mentors from the supplied candidate list.
2. Never invent mentors or qualifications.
3. Consider subject relevance, expertise, qualifications and experience.
4. Consider the preferred mentorship mode.
5. Return at most 5 recommendations.
6. Give each mentor a match score from 0 to 100.
7. Explain the match in one or two clear sentences.
8. Do not use candidate names or invent personal information.

Return JSON in exactly this structure:
{
  "recommendations": [
    {
      "candidateKey": 0,
      "score": 90,
      "reason": "Explanation of why this mentor matches."
    }
  ]
}
`;

        const response = await gemini.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                temperature: 0.2,
                maxOutputTokens: 1200,
                responseMimeType: "application/json",
            },
        });

        const raw = response.text?.trim();

        if (!raw) {
            throw new Error("Gemini returned an empty response");
        }

        const jsonStart = raw.indexOf("{");
        const jsonEnd = raw.lastIndexOf("}");

        if (jsonStart === -1 || jsonEnd === -1) {
            throw new Error("Invalid AI matching response");
        }

        const parsed = JSON.parse(
            raw.slice(jsonStart, jsonEnd + 1)
        );

        if (!Array.isArray(parsed.recommendations)) {
            throw new Error("Invalid recommendations format");
        }

        const usedKeys = new Set();

        const recommendations = parsed.recommendations
            .filter((item) => {
                return (
                    Number.isInteger(item.candidateKey) &&
                    item.candidateKey >= 0 &&
                    item.candidateKey < candidates.length &&
                    !usedKeys.has(item.candidateKey)
                );
            })
            .map((item) => {
                usedKeys.add(item.candidateKey);

                return {
                    candidateKey: item.candidateKey,
                    score: Math.max(
                        0,
                        Math.min(100, Number(item.score) || 0)
                    ),
                    reason:
                        typeof item.reason === "string"
                            ? item.reason.slice(0, 500)
                            : "Relevant expertise match.",
                };
            })
            .slice(0, 5)
            .sort((a, b) => b.score - a.score);

        if (!recommendations.length) {
            throw new Error("Gemini did not return valid matches");
        }

        return {
            recommendations,
            matchingMethod: "gemini",
        };

    } catch (error) {
        console.error(
            "Gemini Mentor Matching Error:",
            error.message
        );

        // Keep matching functional during temporary AI outages
        return {
            recommendations: fallback,
            matchingMethod: "rule_based_fallback",
        };
    }
};
