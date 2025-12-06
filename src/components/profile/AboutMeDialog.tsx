import { useState, useEffect } from 'react';
import { Download, Pencil, Save, X, Loader2, Briefcase, GraduationCap, Code, Award, Check } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

interface ResumeContent {
    summary?: string;
    experience?: Array<{
        title: string;
        company: string;
        duration: string;
        description: string;
    }>;
    education?: Array<{
        degree: string;
        school: string;
        year: string;
    }>;
    skills?: string[];
}

interface AboutMeDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    userProfile: any;
    userId: string;
    displayName: string;
    onSave: () => void;
}

export function AboutMeDialog({
    open,
    onOpenChange,
    userProfile,
    userId,
    displayName,
    onSave,
}: AboutMeDialogProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);

    const defaultResume: ResumeContent = {
        summary: 'Passionate professional with expertise in designing innovative solutions and leading digital transformation initiatives.',
        experience: [
            {
                title: 'Senior Product Designer',
                company: 'Tech Company',
                duration: '2022 - Present',
                description: 'Leading product design initiatives and user experience research.',
            },
        ],
        education: [
            {
                degree: 'Bachelor of Science',
                school: 'University',
                year: '2020',
            },
        ],
        skills: ['Product Design', 'UX Research', 'Figma', 'React', 'Leadership'],
    };

    const [resumeData, setResumeData] = useState<ResumeContent>(
        userProfile?.resume_content || defaultResume
    );
    const [currentSkill, setCurrentSkill] = useState('');

    useEffect(() => {
        if (open) {
            setResumeData(userProfile?.resume_content || defaultResume);
            setIsEditing(false);
        }
    }, [open, userProfile]);

    const handleSave = async () => {
        setLoading(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    resume_content: resumeData,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', userId);

            if (error) throw error;

            toast.success('Resume updated successfully!');
            setIsEditing(false);
            onSave();
        } catch (error: any) {
            console.error('Save error:', error);
            toast.error(error.message || 'Failed to update resume');
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = () => {
        // Create a simple text-based resume for download
        const resumeText = `
${displayName.toUpperCase()}
${userProfile?.title || 'Professional'}
${userProfile?.location || ''}

SUMMARY
${resumeData.summary || ''}

EXPERIENCE
${resumeData.experience?.map(exp => `
${exp.title} at ${exp.company}
${exp.duration}
${exp.description}
`).join('\n') || ''}

EDUCATION
${resumeData.education?.map(edu => `
${edu.degree} - ${edu.school} (${edu.year})
`).join('\n') || ''}

SKILLS
${resumeData.skills?.join(', ') || ''}
    `.trim();

        const blob = new Blob([resumeText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${displayName.replace(/\s+/g, '_')}_Resume.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        toast.success('Resume downloaded!');
    };

    const updateExperience = (index: number, field: string, value: string) => {
        const newExperience = [...(resumeData.experience || [])];
        newExperience[index] = { ...newExperience[index], [field]: value };
        setResumeData({ ...resumeData, experience: newExperience });
    };

    const updateEducation = (index: number, field: string, value: string) => {
        const newEducation = [...(resumeData.education || [])];
        newEducation[index] = { ...newEducation[index], [field]: value };
        setResumeData({ ...resumeData, education: newEducation });
    };

    const addExperience = () => {
        setResumeData({
            ...resumeData,
            experience: [
                ...(resumeData.experience || []),
                { title: '', company: '', duration: '', description: '' },
            ],
        });
    };

    const addEducation = () => {
        setResumeData({
            ...resumeData,
            education: [
                ...(resumeData.education || []),
                { degree: '', school: '', year: '' },
            ],
        });
    };

    const addSkill = () => {
        if (!currentSkill.trim()) return;
        setResumeData({
            ...resumeData,
            skills: [...(resumeData.skills || []), currentSkill.trim()],
        });
        setCurrentSkill('');
    };

    const removeSkill = (indexToRemove: number) => {
        setResumeData({
            ...resumeData,
            skills: (resumeData.skills || []).filter((_, index) => index !== indexToRemove),
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="bg-[#0d1219] border-gray-800 text-gray-100 max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader className="flex flex-row items-center justify-between">
                    <DialogTitle className="text-xl font-bold text-gray-100">About Me</DialogTitle>
                    <div className="flex items-center gap-2">
                        {isEditing ? (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setIsEditing(false)}
                                    className="border-gray-700 text-gray-300 hover:bg-gray-800"
                                >
                                    <X className="w-4 h-4 mr-1" />
                                    Cancel
                                </Button>
                                <Button
                                    size="sm"
                                    onClick={handleSave}
                                    disabled={loading}
                                    className="bg-cyan-400 hover:bg-cyan-500 text-gray-900"
                                >
                                    {loading ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <>
                                            <Save className="w-4 h-4 mr-1" />
                                            Save
                                        </>
                                    )}
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setIsEditing(true)}
                                    className="border-gray-700 text-gray-300 hover:bg-gray-800"
                                >
                                    <Pencil className="w-4 h-4 mr-1" />
                                    Edit
                                </Button>
                                <Button
                                    size="sm"
                                    onClick={handleDownload}
                                    className="bg-cyan-400 hover:bg-cyan-500 text-gray-900"
                                >
                                    <Download className="w-4 h-4 mr-1" />
                                    Download
                                </Button>
                            </>
                        )}
                    </div>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    {/* Header */}
                    <div className="text-center pb-4 border-b border-gray-800">
                        <h2 className="text-2xl font-bold text-white">{displayName}</h2>
                        <p className="text-cyan-400">{userProfile?.title || 'Professional'}</p>
                        <p className="text-gray-500 text-sm">{userProfile?.location}</p>
                    </div>

                    {/* Summary Section */}
                    <div>
                        <div className="flex items-center gap-2 mb-3">
                            <Award className="w-5 h-5 text-cyan-400" />
                            <h3 className="text-lg font-semibold text-white">Summary</h3>
                        </div>
                        {isEditing ? (
                            <textarea
                                value={resumeData.summary || ''}
                                onChange={(e) => setResumeData({ ...resumeData, summary: e.target.value })}
                                className="w-full p-3 rounded-lg bg-white/5 border border-gray-700 text-gray-100 focus:border-cyan-400 focus:outline-none resize-none"
                                rows={3}
                                placeholder="Write a brief summary about yourself..."
                            />
                        ) : (
                            <p className="text-gray-300 leading-relaxed">{resumeData.summary}</p>
                        )}
                    </div>

                    {/* Experience Section */}
                    <div>
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <Briefcase className="w-5 h-5 text-cyan-400" />
                                <h3 className="text-lg font-semibold text-white">Experience</h3>
                            </div>
                            {isEditing && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={addExperience}
                                    className="border-gray-700 text-gray-300 hover:bg-gray-800"
                                >
                                    + Add
                                </Button>
                            )}
                        </div>
                        <div className="space-y-4">
                            {resumeData.experience?.map((exp, index) => (
                                <div key={index} className="p-4 rounded-lg bg-white/5 border border-gray-800">
                                    {isEditing ? (
                                        <div className="space-y-3">
                                            <Input
                                                value={exp.title}
                                                onChange={(e) => updateExperience(index, 'title', e.target.value)}
                                                placeholder="Job Title"
                                                className="bg-white/5 border-gray-700 text-gray-100"
                                            />
                                            <div className="flex gap-3">
                                                <Input
                                                    value={exp.company}
                                                    onChange={(e) => updateExperience(index, 'company', e.target.value)}
                                                    placeholder="Company"
                                                    className="flex-1 bg-white/5 border-gray-700 text-gray-100"
                                                />
                                                <Input
                                                    value={exp.duration}
                                                    onChange={(e) => updateExperience(index, 'duration', e.target.value)}
                                                    placeholder="Duration"
                                                    className="w-40 bg-white/5 border-gray-700 text-gray-100"
                                                />
                                            </div>
                                            <textarea
                                                value={exp.description}
                                                onChange={(e) => updateExperience(index, 'description', e.target.value)}
                                                placeholder="Description"
                                                className="w-full p-3 rounded-lg bg-white/5 border border-gray-700 text-gray-100 focus:border-cyan-400 focus:outline-none resize-none"
                                                rows={2}
                                            />
                                        </div>
                                    ) : (
                                        <>
                                            <div className="flex items-start justify-between mb-2">
                                                <div>
                                                    <h4 className="font-semibold text-white">{exp.title}</h4>
                                                    <p className="text-cyan-400 text-sm">{exp.company}</p>
                                                </div>
                                                <span className="text-gray-500 text-sm">{exp.duration}</span>
                                            </div>
                                            <p className="text-gray-400 text-sm">{exp.description}</p>
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Education Section */}
                    <div>
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <GraduationCap className="w-5 h-5 text-cyan-400" />
                                <h3 className="text-lg font-semibold text-white">Education</h3>
                            </div>
                            {isEditing && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={addEducation}
                                    className="border-gray-700 text-gray-300 hover:bg-gray-800"
                                >
                                    + Add
                                </Button>
                            )}
                        </div>
                        <div className="space-y-3">
                            {resumeData.education?.map((edu, index) => (
                                <div key={index} className="p-4 rounded-lg bg-white/5 border border-gray-800">
                                    {isEditing ? (
                                        <div className="flex gap-3">
                                            <Input
                                                value={edu.degree}
                                                onChange={(e) => updateEducation(index, 'degree', e.target.value)}
                                                placeholder="Degree"
                                                className="flex-1 bg-white/5 border-gray-700 text-gray-100"
                                            />
                                            <Input
                                                value={edu.school}
                                                onChange={(e) => updateEducation(index, 'school', e.target.value)}
                                                placeholder="School"
                                                className="flex-1 bg-white/5 border-gray-700 text-gray-100"
                                            />
                                            <Input
                                                value={edu.year}
                                                onChange={(e) => updateEducation(index, 'year', e.target.value)}
                                                placeholder="Year"
                                                className="w-24 bg-white/5 border-gray-700 text-gray-100"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h4 className="font-semibold text-white">{edu.degree}</h4>
                                                <p className="text-cyan-400 text-sm">{edu.school}</p>
                                            </div>
                                            <span className="text-gray-500 text-sm">{edu.year}</span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Skills Section */}
                    <div>
                        <div className="flex items-center gap-2 mb-3">
                            <Code className="w-5 h-5 text-cyan-400" />
                            <h3 className="text-lg font-semibold text-white">Skills</h3>
                        </div>
                        {isEditing ? (
                            <div className="space-y-3">
                                <div className="flex flex-wrap gap-2">
                                    {resumeData.skills?.map((skill, index) => (
                                        <span
                                            key={index}
                                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-400/10 text-cyan-400 text-sm border border-cyan-400/30"
                                        >
                                            {skill}
                                            <button
                                                onClick={() => removeSkill(index)}
                                                className="hover:text-cyan-200 transition-colors"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                                <div className="flex gap-2">
                                    <Input
                                        value={currentSkill}
                                        onChange={(e) => setCurrentSkill(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                addSkill();
                                            }
                                        }}
                                        placeholder="Type a skill and press Enter"
                                        className="bg-white/5 border-gray-700 text-gray-100"
                                    />
                                    <Button
                                        size="icon"
                                        variant="outline"
                                        onClick={addSkill}
                                        className="border-gray-700 text-gray-300 hover:bg-gray-800"
                                        type="button"
                                    >
                                        <Check className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                {resumeData.skills?.map((skill, index) => (
                                    <span
                                        key={index}
                                        className="px-3 py-1 rounded-full bg-cyan-400/10 text-cyan-400 text-sm border border-cyan-400/30"
                                    >
                                        {skill}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
