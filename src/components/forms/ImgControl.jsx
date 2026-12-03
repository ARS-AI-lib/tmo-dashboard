import ImageSlot from '../ImageSlot.jsx'

// Editable image slot with a 'ลบรูป' button. `path` is a storage STEM (a unique suffix is added on upload);
// onChange receives the returned Image (with its actual storagePath) or null.
export default function ImgControl({ label, image, path, aspect, onChange, alt }) {
  return (
    <div>
      {label && <span className="tmo-fl">{label}</span>}
      <ImageSlot image={image} path={path} aspect={aspect} editable alt={alt} onChange={onChange} />
      {image && <div className="tmo-imgact"><button type="button" className="tmo-mb sm" onClick={() => onChange(null)}>ลบรูป</button></div>}
    </div>
  )
}
