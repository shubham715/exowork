export function skillsForIndustry(masterData, industryName) {
    const industry = masterData?.industries.find(option => option.name === industryName);
    if (!industry) return [];

    const skills = masterData.candidate_skills ?? [];
    return industry.slug === 'all-industries'
        ? skills
        : skills.filter(skill => skill.industry_ids?.includes(industry.id));
}
