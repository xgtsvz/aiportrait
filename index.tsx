import React, { useState, useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI, Modality } from "@google/genai";

const API_KEY = process.env.API_KEY;

const ai = new GoogleGenAI({ apiKey: API_KEY });

const AUTO_OPTION = "Auto";
const SCENE_OPTIONS = ["Original", AUTO_OPTION, "Professional headshot", "Outdoor park", "Urban cityscape", "Cozy cafe", "Studio backdrop", "Beach at sunset", "Custom"];
const STYLE_OPTIONS = ["Original", AUTO_OPTION, "Photorealistic", "Cinematic", "Vintage black and white", "Oil painting", "Watercolor", "Pop art", "Custom"];
const BACKGROUND_OPTIONS = ["Original", AUTO_OPTION, "Solid gray", "Blurred office", "Mountain landscape", "Modern interior", "Bookshelf", "Abstract pattern", "Custom"];
const OUTFIT_OPTIONS = ["Original", AUTO_OPTION, "Casual T-shirt", "Formal suit", "Summer dress", "Winter sweater", "Fantasy armor", "Sci-fi uniform", "Custom"];
const LIGHTING_OPTIONS = ["Original", AUTO_OPTION, "Studio lighting", "Natural sunlight", "Dramatic cinematic lighting", "Backlit", "Golden hour", "Custom"];
const ASPECT_RATIO_OPTIONS = ["As original", "1:1 (Square)", "4:3 (Standard)", "3:4 (Portrait)", "16:9 (Widescreen)", "9:16 (Tall)"];
const RESOLUTION_OPTIONS = ["Standard", "High", "Ultra High"];
const CUSTOM_OPTION = "Custom";

const App = () => {
    const [originalImage, setOriginalImage] = useState<{ file: File, dataUrl: string, mimeType: string } | null>(null);
    const [referenceImage, setReferenceImage] = useState<{ file: File, dataUrl: string, mimeType: string } | null>(null);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isConvertingRef, setIsConvertingRef] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [scene, setScene] = useState(SCENE_OPTIONS[0]);
    const [customScene, setCustomScene] = useState("");
    const [style, setStyle] = useState(STYLE_OPTIONS[0]);
    const [customStyle, setCustomStyle] = useState("");
    const [background, setBackground] = useState(BACKGROUND_OPTIONS[0]);
    const [customBackground, setCustomBackground] = useState("");
    const [outfit, setOutfit] = useState(OUTFIT_OPTIONS[0]);
    const [customOutfit, setCustomOutfit] = useState("");
    const [lighting, setLighting] = useState(LIGHTING_OPTIONS[0]);
    const [customLighting, setCustomLighting] = useState("");
    const [aspectRatio, setAspectRatio] = useState(ASPECT_RATIO_OPTIONS[0]);
    const [resolution, setResolution] = useState(RESOLUTION_OPTIONS[0]);
    const [additionalPrompt, setAdditionalPrompt] = useState("");

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith('image/')) {
                setError("Please upload a valid image file.");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setOriginalImage({
                    file,
                    dataUrl: reader.result as string,
                    mimeType: file.type
                });
                setGeneratedImage(null);
                setError(null);
            };
            reader.onerror = () => {
                setError("Failed to read the image file.");
            }
            reader.readAsDataURL(file);
        }
    };
    
    const handleReferenceImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith('image/')) {
                setError("Please upload a valid image file for the reference photo.");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setReferenceImage({
                    file,
                    dataUrl: reader.result as string,
                    mimeType: file.type
                });
                setError(null);
            };
            reader.onerror = () => {
                setError("Failed to read the reference image file.");
            }
            reader.readAsDataURL(file);
        }
    };

    const buildPrompt = () => {
        const sceneText = scene === CUSTOM_OPTION ? customScene : scene;
        const styleText = style === CUSTOM_OPTION ? customStyle : style;
        const backgroundText = background === CUSTOM_OPTION ? customBackground : background;
        const outfitText = outfit === CUSTOM_OPTION ? customOutfit : outfit;
        const lightingText = lighting === CUSTOM_OPTION ? customLighting : lighting;

        let prompt = `Edit this portrait.`;

        if (scene === SCENE_OPTIONS[0]) { // "Original"
            prompt += `\nScene: Keep the original scene.`;
        } else if (scene === AUTO_OPTION) {
            prompt += `\nScene: Let the AI creatively decide the best scene.`;
        } else {
            prompt += `\nScene: ${sceneText}.`;
        }

        if (style === STYLE_OPTIONS[0]) { // "Original"
            prompt += `\nStyle: Keep the original style.`;
        } else if (style === AUTO_OPTION) {
            prompt += `\nStyle: Let the AI creatively decide the best style.`;
        } else {
            prompt += `\nStyle: ${styleText}.`;
        }

        if (background === BACKGROUND_OPTIONS[0]) { // "Original"
            prompt += `\nBackground: Keep the original background.`;
        } else if (background === AUTO_OPTION) {
            prompt += `\nBackground: Let the AI creatively decide the best background.`;
        } else {
            prompt += `\nBackground: ${backgroundText}.`;
        }
        
        if (outfit === OUTFIT_OPTIONS[0]) { // "Original"
             prompt += `\nOutfit: Keep the original outfit from the image.`;
        } else if (outfit === AUTO_OPTION) {
            prompt += `\nOutfit: Let the AI creatively decide the best outfit.`;
        } else {
             prompt += `\nOutfit: ${outfitText}.`;
        }

        if (lighting === LIGHTING_OPTIONS[0]) { // "Original"
            prompt += `\nLighting: Keep the original lighting.`;
        } else if (lighting === AUTO_OPTION) {
            prompt += `\nLighting: Let the AI creatively decide the best lighting.`;
        } else {
            prompt += `\nLighting: ${lightingText}.`;
        }
        
        if (aspectRatio !== ASPECT_RATIO_OPTIONS[0]) {
            prompt += `\nTarget aspect ratio: ${aspectRatio}.`;
        }

        if (resolution !== RESOLUTION_OPTIONS[0]) {
            prompt += `\nTarget resolution: ${resolution}.`;
        }

        if (additionalPrompt.trim()) {
            prompt += `\nAdditional instructions: ${additionalPrompt.trim()}.`;
        }

        prompt += `\nThe final image should focus on the subject with the specified edits.`;

        return prompt;
    };
    
    const handleConvertReferenceToPrompt = async () => {
        if (!referenceImage) {
            setError("Please upload a reference image first to convert it to a prompt.");
            return;
        }

        setIsConvertingRef(true);
        setError(null);

        try {
            const base64Data = referenceImage.dataUrl.split(',')[1];
            const imagePart = {
                inlineData: {
                    data: base64Data,
                    mimeType: referenceImage.mimeType,
                },
            };
            const textPart = {
                text: "You are an expert prompt engineer. Describe the following image in detail. Create a descriptive prompt that could be used with a text-to-image AI to recreate a similar image. Focus on subject, setting, style, composition, colors, lighting, and mood."
            };

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, textPart] },
            });

            setAdditionalPrompt(prev => prev ? `${prev}\n\n---\n\n${response.text}` : response.text);
            setReferenceImage(null); // Clear the reference image as requested

        } catch (err) {
            console.error(err);
            setError("An error occurred while converting the reference image to a prompt.");
        } finally {
            setIsConvertingRef(false);
        }
    };


    const handleSubmit = async () => {
        if (!originalImage && !additionalPrompt.trim()) {
            setError("Please upload an image or enter a prompt.");
            return;
        }

        setIsLoading(true);
        setError(null);
        setGeneratedImage(null);

        try {
            if (originalImage) {
                // Mode 1: Image Editing
                const prompt = buildPrompt();
                const base64Data = originalImage.dataUrl.split(',')[1];

                const response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash-image',
                    contents: {
                        parts: [
                            {
                                inlineData: {
                                    data: base64Data,
                                    mimeType: originalImage.mimeType,
                                },
                            },
                            { text: prompt },
                        ],
                    },
                    config: {
                        responseModalities: [Modality.IMAGE, Modality.TEXT],
                    },
                });
                
                const imagePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
                if (imagePart?.inlineData) {
                    const base64ImageBytes = imagePart.inlineData.data;
                    const imageUrl = `data:${imagePart.inlineData.mimeType};base64,${base64ImageBytes}`;
                    setGeneratedImage(imageUrl);
                } else {
                    const textPart = response.candidates?.[0]?.content?.parts?.find(part => part.text);
                    const errorMessage = textPart?.text || "The model did not return an image. Please try adjusting your prompt.";
                    setError(errorMessage);
                }
            } else {
                // Mode 2: Text-to-Image Generation
                const sceneText = scene === CUSTOM_OPTION ? customScene : scene;
                const styleText = style === CUSTOM_OPTION ? customStyle : style;
                const backgroundText = background === CUSTOM_OPTION ? customBackground : background;
                const outfitText = outfit === CUSTOM_OPTION ? customOutfit : outfit;
                const lightingText = lighting === CUSTOM_OPTION ? customLighting : lighting;

                let textToImagePrompt = additionalPrompt.trim();

                if (scene !== SCENE_OPTIONS[0] && scene !== AUTO_OPTION && sceneText) textToImagePrompt += `, scene: ${sceneText}`;
                if (style !== STYLE_OPTIONS[0] && style !== AUTO_OPTION && styleText) textToImagePrompt += `, style: ${styleText}`;
                if (background !== BACKGROUND_OPTIONS[0] && background !== AUTO_OPTION && backgroundText) textToImagePrompt += `, background: ${backgroundText}`;
                if (outfit !== OUTFIT_OPTIONS[0] && outfit !== AUTO_OPTION && outfitText) textToImagePrompt += `, outfit: ${outfitText}`;
                if (lighting !== LIGHTING_OPTIONS[0] && lighting !== AUTO_OPTION && lightingText) textToImagePrompt += `, lighting: ${lightingText}`;
                
                const aspectRatioMap: {[key: string]: "1:1" | "4:3" | "3:4" | "16:9" | "9:16"} = {
                    "1:1 (Square)": "1:1", "4:3 (Standard)": "4:3", "3:4 (Portrait)": "3:4",
                    "16:9 (Widescreen)": "16:9", "9:16 (Tall)": "9:16",
                };
                const selectedAspectRatio = aspectRatioMap[aspectRatio] || "1:1";

                const response = await ai.models.generateImages({
                    model: 'imagen-4.0-generate-001',
                    prompt: textToImagePrompt,
                    config: {
                      numberOfImages: 1,
                      outputMimeType: 'image/jpeg',
                      aspectRatio: selectedAspectRatio,
                    },
                });

                const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
                const imageUrl = `data:image/jpeg;base64,${base64ImageBytes}`;
                setGeneratedImage(imageUrl);
            }
        } catch (err) {
            console.error(err);
            setError("An error occurred while generating the image. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleDownload = () => {
        if (!generatedImage) return;
        const link = document.createElement('a');
        const randomFileName = `portrait-${Date.now()}-${Math.floor(Math.random() * 1000)}.png`;
        link.download = randomFileName;
        link.href = generatedImage;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    
    const handleCreateNew = () => {
        setOriginalImage(null);
        setReferenceImage(null);
        setGeneratedImage(null);
        setIsLoading(false);
        setIsConvertingRef(false);
        setError(null);

        setScene(SCENE_OPTIONS[0]);
        setCustomScene("");
        setStyle(STYLE_OPTIONS[0]);
        setCustomStyle("");
        setBackground(BACKGROUND_OPTIONS[0]);
        setCustomBackground("");
        setOutfit(OUTFIT_OPTIONS[0]);
        setCustomOutfit("");
        setLighting(LIGHTING_OPTIONS[0]);
        setCustomLighting("");
        setAspectRatio(ASPECT_RATIO_OPTIONS[0]);
        setResolution(RESOLUTION_OPTIONS[0]);
        setAdditionalPrompt("");

        const fileUpload = document.getElementById('file-upload') as HTMLInputElement;
        if (fileUpload) fileUpload.value = '';
        const refUpload = document.getElementById('ref-upload') as HTMLInputElement;
        if (refUpload) refUpload.value = '';
    };
    
    const renderDropdown = (label: string, value: string, setValue: (v: string) => void, options: string[], customValue: string, setCustomValue: (v: string) => void) => (
         <div className="control-group">
            <label htmlFor={label.toLowerCase()}>{label}</label>
            <select id={label.toLowerCase()} value={value} onChange={e => setValue(e.target.value)} aria-label={`Select ${label}`}>
                {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
            {value === CUSTOM_OPTION && (
                <input
                    type="text"
                    value={customValue}
                    onChange={e => setCustomValue(e.target.value)}
                    placeholder={`Enter custom ${label.toLowerCase()}`}
                    aria-label={`Custom ${label}`}
                    style={{ marginTop: '8px' }}
                />
            )}
        </div>
    );

    return (
        <div className="app-container" role="main">
            <h1>AI Portrait Editor</h1>
            <div className="controls-panel">
                <div className="control-group">
                    <label htmlFor="file-upload" className="custom-file-upload">Upload Image (for editing)</label>
                    <input id="file-upload" type="file" onChange={handleImageChange} accept="image/png, image/jpeg, image/webp" />
                     {originalImage && (
                        <div className="thumbnail-container">
                            <img src={originalImage.dataUrl} alt="Uploaded thumbnail" className="thumbnail" />
                            <span>{originalImage.file.name}</span>
                        </div>
                    )}
                </div>

                <div className="control-group">
                    <label htmlFor="ref-upload" className="custom-file-upload">Upload Reference Photo (for prompt)</label>
                    <input id="ref-upload" type="file" onChange={handleReferenceImageChange} accept="image/png, image/jpeg, image/webp" />
                    <button onClick={handleConvertReferenceToPrompt} disabled={!referenceImage || isConvertingRef} className="secondary-button">
                        {isConvertingRef ? 'Converting...' : 'Convert Reference to Prompt'}
                    </button>
                    {referenceImage && (
                        <div className="thumbnail-container">
                            <img src={referenceImage.dataUrl} alt="Reference thumbnail" className="thumbnail" />
                            <span>{referenceImage.file.name}</span>
                        </div>
                    )}
                </div>


                {renderDropdown("Scene", scene, setScene, SCENE_OPTIONS, customScene, setCustomScene)}
                {renderDropdown("Style", style, setStyle, STYLE_OPTIONS, customStyle, setCustomStyle)}
                {renderDropdown("Background", background, setBackground, BACKGROUND_OPTIONS, customBackground, setCustomBackground)}
                {renderDropdown("Outfit", outfit, setOutfit, OUTFIT_OPTIONS, customOutfit, setCustomOutfit)}
                {renderDropdown("Lighting", lighting, setLighting, LIGHTING_OPTIONS, customLighting, setCustomLighting)}
                
                <div className="control-group">
                    <label htmlFor="aspect-ratio">Aspect Ratio</label>
                    <select id="aspect-ratio" value={aspectRatio} onChange={e => setAspectRatio(e.target.value)} aria-label="Select Aspect Ratio">
                        {ASPECT_RATIO_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>

                <div className="control-group">
                    <label htmlFor="resolution">Resolution</label>
                    <select id="resolution" value={resolution} onChange={e => setResolution(e.target.value)} aria-label="Select Resolution">
                        {RESOLUTION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>

                <div className="control-group">
                    <label htmlFor="additional-prompt">Additional Prompt</label>
                    <textarea
                        id="additional-prompt"
                        value={additionalPrompt}
                        onChange={e => setAdditionalPrompt(e.target.value)}
                        placeholder="e.g., add a red scarf, make the subject smile, change hair color to blue"
                        aria-label="Additional Prompt"
                        rows={4}
                    />
                    {additionalPrompt && (
                        <button onClick={() => setAdditionalPrompt('')} className="clear-prompt-button">
                            Clear Prompt
                        </button>
                    )}
                </div>

                <button onClick={handleSubmit} disabled={(!originalImage && !additionalPrompt.trim()) || isLoading} className="generate-button" aria-live="polite">
                    {isLoading ? 'Generating...' : 'Generate'}
                </button>
                {error && <p role="alert" style={{ color: 'var(--primary-red)' }}>{error}</p>}
            </div>
            <div className="image-panel">
                 {isLoading && (
                    <div className="loader-container">
                        <div className="loader"></div>
                        <p>Brewing your masterpiece...</p>
                    </div>
                )}
                {!generatedImage && !isLoading && (
                    <p className="placeholder-text">Your generated image will appear here</p>
                )}
                {generatedImage && (
                    <>
                        <img src={generatedImage} alt="Generated portrait" className="generated-image" />
                        <div className="action-buttons-container">
                             <button onClick={handleDownload} className="download-button">Download Image</button>
                             <button onClick={handleCreateNew} className="create-new-button">Create New</button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(<App />);