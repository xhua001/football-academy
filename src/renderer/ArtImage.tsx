import {useState} from 'react'
import {assetManifest, assetSources} from '../data/assetManifest'

type Props = {sources: string[]; alt?: string; className?: string}

export function ArtImage(props: Props) {
  return <ImageSequence key={props.sources.join('|')} {...props}/>
}

function ImageSequence({sources, alt = '', className}: Props) {
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  if (!sources[index]) return <span className={className} role="img" aria-label={alt}/>
  return <img key={index} src={sources[index]} alt={alt} className={className} draggable={false}
    style={{visibility: ready ? 'visible' : 'hidden'}}
    onLoad={() => setReady(true)} onError={() => {setReady(false); setIndex(index + 1)}}/>
}

export function Backdrop({scene}: {scene: string}) {
  return <ArtImage className="backdrop" sources={assetSources(assetManifest.backgrounds[scene], assetManifest.backgrounds.campus)}/>
}
