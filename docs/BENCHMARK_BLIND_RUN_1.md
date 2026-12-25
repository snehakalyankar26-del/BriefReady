# First blind run (frozen)

Held-out set 1, scored once before any change was made in response to it. Kept as recorded.

## Held-out (not used for tuning)

### Offline rules

| Language | Cases | TP | FP | FN | Precision | Recall |
|---|---|---|---|---|---|---|
| en | 10 | 18 | 7 | 15 | 72.0% | 54.5% |
| hinglish | 10 | 18 | 5 | 13 | 78.3% | 58.1% |
| hi | 10 | 13 | 3 | 14 | 81.3% | 48.1% |
| es | 10 | 20 | 3 | 11 | 87.0% | 64.5% |
| all | 40 | 69 | 18 | 53 | 79.3% | 56.6% |

<details><summary>Every error</summary>

- `held-en-01`: missed scope: website; scope: online order form
- `held-en-02`: missed scope: pick a time slot; scope: get a reminder · wrong exclude: actually no
- `held-en-03`: missed scope: new logo · wrong exclude: not now
- `held-en-05`: missed scope: careers page
- `held-en-06`: missed exclude: dont want a blog; scope: product catalog; scope: contact form; budget: 2500 · wrong scope: blog; exclude: drop the blog; budget: we dont want a blog anymore just the product catalog and a contact form and like the budget was 3000
- `held-en-07`: missed scope: landing page; scope: countdown timer; owner: Priya will write the copy
- `held-en-08`: missed scope: log their workouts; scope: progress charts · wrong optional: thats phase two honestly
- `held-en-09`: wrong exclude: we don't want that
- `held-hinglish-01`: missed scope: menu page
- `held-hinglish-02`: missed scope: attendance mark ho jaye; scope: fees ka reminder · wrong exclude: nahi nahi
- `held-hinglish-03`: missed scope: visiting card · wrong revisions: Do baar changes
- `held-hinglish-05`: missed owner: photos bhi hum hi bhejenge; optional: Blog baad mein dekhenge · wrong exclude: Blog baad mein dekhenge, abhi nahi
- `held-hinglish-06`: missed exclude: chatbot bola tha na wo rehne do nahi chahiye; scope: product catalogue
- `held-hinglish-07`: missed scope: WhatsApp pe confirmation
- `held-hinglish-08`: missed scope: filter ho colour wise; scope: payment UPI se; optional: wishlist agar possible ho toh baad mein
- `held-hinglish-09`: missed scope: Portfolio site · wrong exclude: 3 pages nahi
- `held-hinglish-10`: wrong optional: baaki details main baad mein batata hoon
- `held-hi-01`: missed scope: वेबसाइट; scope: एडमिशन फ़ॉर्म
- `held-hi-02`: missed scope: लोग ऑर्डर कर सकें
- `held-hi-03`: wrong date: 10 मार्च तक; exclude: माफ़ कीजिए, 10 नहीं
- `held-hi-06`: missed scope: संपर्क पेज; scope: सेवाओं की सूची; optional: आगे चलकर शायद हिंदी अंग्रेज़ी दोनों भाषा · wrong scope: ब्लॉग
- `held-hi-07`: missed scope: शादी के निमंत्रण का डिज़ाइन; budget: पाँच हज़ार रुपये
- `held-hi-08`: missed scope: साइट; scope: दान का विकल्प; scope: कार्यक्रम का कैलेंडर; budget: पच्चीस हज़ार
- `held-hi-09`: missed scope: वेबसाइट; owner: फ़ोटो हमारे भाई रमेश भेजेंगे
- `held-es-01`: missed scope: formulario de citas; scope: sección de servicios
- `held-es-02`: missed scope: tienda online; scope: pagar con tarjeta · wrong exclude: queremos como una tienda online sabes y que se pueda pagar con tarjeta y lo necesitamos para el 3 de mayo no
- `held-es-03`: missed scope: tarjetas de presentación
- `held-es-06`: missed exclude: lo del chat en vivo quítalo; scope: catálogo de muebles · wrong budget: 2000 euros
- `held-es-07`: missed owner: Marta, de nuestro equipo, enviará el contenido
- `held-es-08`: missed scope: landing para el festival; scope: venta de entradas; scope: mapa del recinto
- `held-es-09`: wrong scope: menú

</details>
