import { supabase } from './supabase';

/**
 * Compresses an image file using canvas
 * @param file - Input image file
 * @param maxWidth - Maximum width in pixels
 * @param maxHeight - Maximum height in pixels
 * @param quality - JPEG quality (0-1)
 * @returns Compressed file
 */
export async function compressImage(
    file: File,
    maxWidth: number = 800,
    maxHeight: number = 800,
    quality: number = 0.8
): Promise<File> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                // Calculate new dimensions
                if (width > height) {
                    if (width > maxWidth) {
                        height *= maxWidth / width;
                        width = maxWidth;
                    }
                } else {
                    if (height > maxHeight) {
                        width *= maxHeight / height;
                        height = maxHeight;
                    }
                }

                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Could not get canvas context'));
                    return;
                }

                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob(
                    (blob) => {
                        if (!blob) {
                            reject(new Error('Canvas to Blob conversion failed'));
                            return;
                        }
                        const compressedFile = new File([blob], file.name, {
                            type: 'image/jpeg',
                            lastModified: Date.now(),
                        });
                        resolve(compressedFile);
                    },
                    'image/jpeg',
                    quality
                );
            };
            img.onerror = () => reject(new Error('Image loading failed'));
        };
        reader.onerror = () => reject(new Error('File reading failed'));
    });
}

/**
 * Uploads an image to Supabase storage
 * @param file - Image file to upload
 * @param bucket - Storage bucket name
 * @param path - File path in bucket
 * @param onProgress - Optional progress callback
 * @returns Public URL of uploaded image
 */
export async function uploadImage(
    file: File,
    bucket: string,
    path: string,
    onProgress?: (progress: number) => void
): Promise<string> {
    try {
        // Upload to Supabase storage
        const { data, error } = await supabase.storage
            .from(bucket)
            .upload(path, file, {
                cacheControl: '3600',
                upsert: true,
            });

        if (error) {
            throw error;
        }

        // Get public URL
        const { data: urlData } = supabase.storage
            .from(bucket)
            .getPublicUrl(path);

        if (onProgress) {
            onProgress(100);
        }

        return urlData.publicUrl;
    } catch (error) {
        console.error('Upload error:', error);
        throw error;
    }
}

/**
 * Gets the public URL for an image in storage
 * @param bucket - Storage bucket name
 * @param path - File path in bucket
 * @returns Public URL
 */
export function getImageUrl(bucket: string, path: string): string {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
}

/**
 * Deletes an image from storage
 * @param bucket - Storage bucket name
 * @param path - File path in bucket
 */
export async function deleteImage(bucket: string, path: string): Promise<void> {
    const { error } = await supabase.storage.from(bucket).remove([path]);
    if (error) {
        throw error;
    }
}

/**
 * Uploads multiple images to storage
 * @param files - Array of image files
 * @param bucket - Storage bucket name
 * @param folderPath - Folder path in bucket
 * @param onProgress - Optional progress callback
 * @returns Array of public URLs
 */
export async function uploadMultipleImages(
    files: File[],
    bucket: string,
    folderPath: string,
    onProgress?: (progress: number) => void
): Promise<string[]> {
    const urls: string[] = [];
    const total = files.length;

    for (let i = 0; i < total; i++) {
        const file = files[i];
        const timestamp = Date.now();
        const randomString = Math.random().toString(36).substring(7);
        const filePath = `${folderPath}/${timestamp}-${randomString}.jpg`;

        const url = await uploadImage(file, bucket, filePath);
        urls.push(url);

        if (onProgress) {
            onProgress(((i + 1) / total) * 100);
        }
    }

    return urls;
}

/**
 * Validates if a file is an image
 * @param file - File to validate
 * @returns true if file is an image
 */
export function isImageFile(file: File): boolean {
    return file.type.startsWith('image/');
}

/**
 * Validates image file size
 * @param file - File to validate
 * @param maxSizeMB - Maximum size in MB
 * @returns true if file size is within limit
 */
export function validateImageSize(file: File, maxSizeMB: number = 5): boolean {
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    return file.size <= maxSizeBytes;
}
