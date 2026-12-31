# assets_src/ — art and sound sources

sprites/   PNG sprite sources (snake_case file names)
audio/     OGG / WAV sound sources

The game's build embeds these files into index.html. When the game declares
them in settings manifests (graphics.yaml / audio.yaml), GameForge's Assets
page can swap them without touching code.
