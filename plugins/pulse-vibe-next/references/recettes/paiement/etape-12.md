### 12. Pay with the test cards

Future expiry date, any 3-digit code:

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | payment accepted |
| `4000 0000 0000 3220` | 3D Secure authentication requested, then payment accepted |
| `4000 0000 0000 0002` | refused (`card_declined`) |
| `4000 0000 0000 9995` | refused, insufficient funds |

