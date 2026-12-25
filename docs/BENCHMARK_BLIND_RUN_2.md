# Held-out set 2: first, unseen scoring

Frozen copy of the run made before any rule change that followed set 2. Do not regenerate.

## Held-out set 2 (unseen: scored after the rules were final)

### Offline rules

| Language | Cases | TP | FP | FN | Precision | Recall |
|---|---|---|---|---|---|---|
| en | 10 | 23 | 3 | 14 | 88.5% | 62.2% |
| hinglish | 10 | 18 | 2 | 17 | 90.0% | 51.4% |
| hi | 10 | 14 | 5 | 20 | 73.7% | 41.2% |
| es | 10 | 21 | 1 | 14 | 95.5% | 60.0% |
| all | 40 | 76 | 11 | 65 | 87.4% | 53.9% |

<details><summary>Every error</summary>

- `held2-en-01`: missed scope: price list
- `held2-en-02`: missed scope: doctor profiles section; scope: appointment request form
- `held2-en-03`: missed scope: class timings; scope: member check in with qr
- `held2-en-05`: missed scope: donation page; optional: A blog would be nice someday · wrong budget: Budget was $1,200; scope: blog
- `held2-en-06`: missed scope: menu with photos; owner: my nephew will click them
- `held2-en-07`: missed scope: notice board; scope: homework uploads
- `held2-en-08`: missed scope: portfolio site; scope: galleries by event; revisions: 2 rounds · wrong revisions: 3 rounds of changes
- `held2-hinglish-01`: missed scope: services ki list; scope: online booking
- `held2-hinglish-02`: missed scope: Membership renewal reminder; scope: attendance
- `held2-hinglish-03`: missed scope: admission form; scope: notice board
- `held2-hinglish-05`: missed scope: menu online dikhana hai; scope: QR code se khule · wrong exclude: 25 tareekh nahi
- `held2-hinglish-06`: missed scope: donation button; scope: events ka page
- `held2-hinglish-07`: missed scope: Clinic website; scope: Appointment form; budget: 35k · wrong budget: Budget pehle 30k
- `held2-hinglish-09`: missed scope: portfolio chahiye; scope: wedding aur prewedding ke alag albums; scope: client apni photo select kar sake
- `held2-hinglish-10`: missed scope: visiting card
- `held2-hi-01`: missed scope: रेट लिस्ट
- `held2-hi-02`: missed scope: होमवर्क दिखे; scope: फीस की जानकारी; scope: अटेंडेंस; optional: बस ट्रैकिंग अभी नहीं बाद में सोचेंगे · wrong exclude: बस ट्रैकिंग अभी नहीं बाद में सोचेंगे
- `held2-hi-03`: missed scope: डॉक्टर का परिचय; scope: अपॉइंटमेंट फ़ॉर्म
- `held2-hi-05`: missed scope: क्लास का टाइम टेबल; scope: मेंबरशिप के प्लान
- `held2-hi-06`: missed scope: दान लेने वाला पेज; scope: स्वयंसेवक पंजीकरण फ़ॉर्म; budget: 50,000 रुपये · wrong budget: 40,000 रुपये
- `held2-hi-07`: missed exclude: होम डिलीवरी का कोई ऑप्शन नहीं रखना; date: तीन हफ्ते में
- `held2-hi-08`: wrong optional: कुछ बढ़िया सा बना दीजिए जो अच्छा लगे, जल्दी हो तो अच्छा है, पैसों की बात बाद में कर लेंगे
- `held2-hi-09`: missed scope: वेबसाइट चाहिए; scope: गैलरी; scope: संपर्क फ़ॉर्म
- `held2-hi-10`: missed scope: एक बैनर; revisions: दो राउंड; owner: फ़ोटो मेरा भाई भेजेगा · wrong revisions: तीन राउंड सुधार; exclude: नहीं दो राउंड ही काफ़ी हैं
- `held2-es-01`: missed scope: lista de precios
- `held2-es-02`: missed scope: horarios de clases; scope: control de entrada con código qr
- `held2-es-03`: missed scope: formulario de citas; scope: perfiles de los doctores
- `held2-es-06`: missed scope: botón de donaciones; scope: calendario de eventos · wrong budget: 900 dólares
- `held2-es-07`: missed scope: tablón de avisos; scope: subida de tareas; exclude: nada de chat entre padres; date: en seis semanas
- `held2-es-09`: missed scope: portafolio; owner: las imágenes te las paso yo
- `held2-es-10`: missed scope: tarjetas de visita

</details>

### AI (Gemini, merged with rule safety checks)

**Not run:** no `GEMINI_API_KEY` was available, so there are no AI numbers.
