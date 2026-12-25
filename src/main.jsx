import React from 'react'
import ReactDOM from 'react-dom/client'
import { BaseTexture, MIPMAP_MODES } from 'pixi.js'
import App from './App'
import './styles.css'

// our games turn mipmaps off, so small images look as sharp here as there
BaseTexture.defaultOptions.mipmap = MIPMAP_MODES.OFF

ReactDOM.createRoot(document.getElementById('root')).render(
	<React.StrictMode>
		<App />
	</React.StrictMode>
)