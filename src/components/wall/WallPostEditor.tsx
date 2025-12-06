import { useState, useRef } from 'react';
import { Image as ImageIcon, X, Loader2, BarChart2, Plus, Minus } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { useWallPosts } from '../../hooks/useWallPosts';
import { isImageFile, validateImageSize } from '../../lib/imageUtils';
import { toast } from 'sonner';

interface WallPostEditorProps {
    userId: string;
    userInitials: string;
    onPostCreated?: () => void;
}

export function WallPostEditor({ userId, userInitials, onPostCreated }: WallPostEditorProps) {
    const [content, setContent] = useState('');
    const [selectedImages, setSelectedImages] = useState<File[]>([]);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);
    const [isPollMode, setIsPollMode] = useState(false);
    const [pollQuestion, setPollQuestion] = useState('');
    const [pollOptions, setPollOptions] = useState<{ id: string; text: string }[]>([
        { id: '1', text: '' },
        { id: '2', text: '' }
    ]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const { createPost, loading } = useWallPosts();

    const characterLimit = 3000;
    const characterCount = content.length;
    const isOverLimit = characterCount > characterLimit;

    // Handle content change
    const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const newContent = e.target.value;
        if (newContent.length <= characterLimit) {
            setContent(newContent);
        }
    };

    // Handle image selection
    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const validFiles: File[] = [];
        for (const file of files) {
            if (!isImageFile(file)) {
                toast.error(`${file.name} is not an image`);
                continue;
            }
            if (!validateImageSize(file, 10)) {
                toast.error(`${file.name} is too large (max 10MB)`);
                continue;
            }
            validFiles.push(file);
        }

        if (validFiles.length === 0) return;

        // Limit to 4 images total
        const newImages = [...selectedImages, ...validFiles].slice(0, 4);
        setSelectedImages(newImages);

        // Create previews
        const newPreviews: string[] = [];
        newImages.forEach((file) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                newPreviews.push(reader.result as string);
                if (newPreviews.length === newImages.length) {
                    setImagePreviews(newPreviews);
                }
            };
            reader.readAsDataURL(file);
        });

        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Remove image
    const removeImage = (index: number) => {
        setSelectedImages(prev => prev.filter((_, i) => i !== index));
        setImagePreviews(prev => prev.filter((_, i) => i !== index));
    };

    // Poll handlers
    const addPollOption = () => {
        if (pollOptions.length < 5) {
            setPollOptions([...pollOptions, { id: String(Date.now()), text: '' }]);
        }
    };

    const removePollOption = (index: number) => {
        if (pollOptions.length > 2) {
            setPollOptions(pollOptions.filter((_, i) => i !== index));
        }
    };

    const updatePollOption = (index: number, text: string) => {
        const newOptions = [...pollOptions];
        newOptions[index].text = text;
        setPollOptions(newOptions);
    };

    const togglePollMode = () => {
        if (isPollMode) {
            setIsPollMode(false);
            setPollQuestion('');
            setPollOptions([{ id: '1', text: '' }, { id: '2', text: '' }]);
        } else {
            setIsPollMode(true);
            setSelectedImages([]); // Clear images when switching to poll
            setImagePreviews([]);
        }
    };

    // Handle post submission
    const handleSubmit = async () => {
        if (!content.trim()) {
            toast.error('Please enter some content');
            return;
        }

        if (isOverLimit) {
            toast.error('Content exceeds character limit');
            return;
        }

        if (isPollMode) {
            if (!pollQuestion.trim()) {
                toast.error('Please enter a poll question');
                return;
            }
            if (pollOptions.some(opt => !opt.text.trim())) {
                toast.error('Please fill in all poll options');
                return;
            }
        }

        const result = await createPost(
            content,
            userId,
            !isPollMode && selectedImages.length > 0 ? selectedImages : undefined,
            isPollMode ? pollQuestion : undefined,
            isPollMode ? pollOptions : undefined
        );

        if (result) {
            // Reset form
            setContent('');
            setSelectedImages([]);
            setImagePreviews([]);
            setIsPollMode(false);
            setPollQuestion('');
            setPollOptions([{ id: '1', text: '' }, { id: '2', text: '' }]);
            onPostCreated?.();
        }
    };

    return (
        <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 mb-4">
            <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-cyan-400 flex items-center justify-center text-gray-900 flex-shrink-0 font-bold">
                    {userInitials}
                </div>
                <div className="flex-1">
                    <textarea
                        placeholder="Share something with your connections..."
                        className="w-full bg-gray-800/60 border border-gray-700/50 text-gray-100 placeholder:text-gray-500 rounded-lg p-4 resize-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/30 min-h-[100px]"
                        value={content}
                        onChange={handleContentChange}
                    />

                    {/* Character Counter */}
                    <div className={`text-sm text-right mt-1 ${isOverLimit ? 'text-red-400' : 'text-gray-500'}`}>
                        {characterCount}/{characterLimit}
                    </div>

                    {/* Poll Creator */}
                    {isPollMode && (
                        <div className="mt-4 space-y-3 bg-gray-900/50 p-4 rounded-lg border border-gray-700/50">
                            <Input
                                placeholder="Ask a question..."
                                value={pollQuestion}
                                onChange={(e) => setPollQuestion(e.target.value)}
                                className="bg-gray-800/60 border-gray-700 text-gray-100 placeholder:text-gray-500 mb-2"
                            />
                            <div className="space-y-2">
                                {pollOptions.map((option, index) => (
                                    <div key={option.id} className="flex gap-2">
                                        <Input
                                            placeholder={`Option ${index + 1}`}
                                            value={option.text}
                                            onChange={(e) => updatePollOption(index, e.target.value)}
                                            className="bg-gray-800/60 border-gray-700 text-gray-100 placeholder:text-gray-500"
                                        />
                                        {pollOptions.length > 2 && (
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => removePollOption(index)}
                                                className="text-gray-400 hover:text-red-400"
                                            >
                                                <Minus className="w-4 h-4" />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                            {pollOptions.length < 5 && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={addPollOption}
                                    className="w-full border-dashed border-gray-700 text-gray-400 hover:text-cyan-400 hover:border-cyan-400/50"
                                >
                                    <Plus className="w-4 h-4 mr-2" />
                                    Add Option
                                </Button>
                            )}
                        </div>
                    )}

                    {/* Image Previews */}
                    {!isPollMode && imagePreviews.length > 0 && (
                        <div className="grid grid-cols-2 gap-2 mt-3">
                            {imagePreviews.map((preview, index) => (
                                <div key={index} className="relative group">
                                    <img
                                        src={preview}
                                        alt={`Preview ${index + 1}`}
                                        className="w-full h-32 object-cover rounded-lg"
                                    />
                                    <button
                                        onClick={() => removeImage(index)}
                                        className="absolute top-2 right-2 p-1 bg-black/70 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageSelect}
                className="hidden"
            />

            <div className="flex items-center justify-between">
                <div className="flex gap-2">
                    <button
                        onClick={() => {
                            if (isPollMode) togglePollMode();
                            fileInputRef.current?.click();
                        }}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${selectedImages.length > 0
                            ? 'bg-cyan-400/20 text-cyan-400'
                            : 'text-gray-400 hover:text-cyan-400 hover:bg-gray-800/50'
                            }`}
                    >
                        <ImageIcon className="w-5 h-5" />
                        <span className="text-sm">Image{selectedImages.length > 0 ? ` (${selectedImages.length})` : ''}</span>
                    </button>
                    <button
                        onClick={togglePollMode}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${isPollMode
                            ? 'bg-cyan-400/20 text-cyan-400'
                            : 'text-gray-400 hover:text-cyan-400 hover:bg-gray-800/50'
                            }`}
                    >
                        <BarChart2 className="w-5 h-5" />
                        <span className="text-sm">Poll</span>
                    </button>
                </div>
                <Button
                    onClick={handleSubmit}
                    disabled={loading || !content.trim() || isOverLimit}
                    className="bg-cyan-400 hover:bg-cyan-500 text-gray-900 px-6 rounded-full"
                >
                    {loading ? (
                        <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Posting...
                        </>
                    ) : (
                        'Post'
                    )}
                </Button>
            </div>
        </div>
    );
}
