const EmptyGallery = ({ onSelect }: { onSelect: () => void }) => (
    <div className="empty-gallery">
        <svg className="upload-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <p className="empty-title">No images uploaded yet</p>
        <p className="empty-description">Upload some images to start building a figure</p>
        <button onClick={onSelect} className="action-button upload-button empty-upload">Select Images</button>
    </div>
);

export default EmptyGallery;
