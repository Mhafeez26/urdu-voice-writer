# Urdu Voice Writer (آواز نویس)

Speak Urdu and it is written in Urdu script. Python (Flask) backend, HTML/CSS/JavaScript frontend.

## Run
```
pip install -r requirements.txt
python run.py
```
Open http://127.0.0.1:5000 in Chrome or Edge and allow the microphone. Speech recognition uses the browser's service and needs internet.

## AI correction (optional)
Set `ANTHROPIC_API_KEY` before starting to enable AI proofreading (paid API; the text is sent to Anthropic).
Without it, correction applies only your personal dictionary. `UVW_MODEL` changes the model.

## Voice commands
| Say | Result |
|---|---|
| نئی لائن | new line |
| فل اسٹاپ / ختمہ | ۔ |
| کوما | ، |
| سوالیہ نشان | ؟ |
| آخری لفظ مٹاؤ | delete last word |
| واپس کرو | undo |
| X کی جگہ Y لکھو | replace X with Y and remember it |
| درست کرو | correct the document |
| لکھنا بند کرو | stop the mic |

You can also select a wrong word with the mouse and speak the right one.

## Limits
Single user, meant to run on your own computer. There is no login, so do not expose it to the internet as it is.
