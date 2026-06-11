<?php

/**
 * STUB de referencia — integrar en Laravel API Global.
 * Tras checkout exitoso, notifica al microservicio Node.
 *
 * Configurar en .env:
 *   REALTIME_SERVICE_URL=http://localhost:4000
 *   REALTIME_INTERNAL_API_KEY=dev-internal-key
 */

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class SeatCheckoutController extends Controller
{
    public function checkout(Request $request, string $tenantId, string $eventoId): JsonResponse
    {
        $validated = $request->validate([
            'asientos' => 'required|array|min:1',
            'asientos.*.asiento_id' => 'required|string',
            'payment_reference' => 'required|string',
        ]);

        // 1. Procesar pago en core transaccional Laravel (omitted stub)
        // 2. Notificar venta al microservicio realtime

        $response = Http::withHeaders([
            'X-Internal-Api-Key' => config('services.realtime.internal_api_key'),
        ])->post(
            config('services.realtime.url') . "/internal/v1/events/{$eventoId}/seats/bulk-sold",
            [
                'tenant_id' => $tenantId,
                'asientos' => collect($validated['asientos'])->map(fn ($s, $i) => [
                    'asiento_id' => $s['asiento_id'],
                    'canal' => 'web',
                    'ticket_id' => "tk_{$validated['payment_reference']}_{$i}",
                ])->all(),
            ]
        );

        if (!$response->successful()) {
            return response()->json(['error' => 'Realtime sync failed'], 502);
        }

        return response()->json(['success' => true, 'data' => $response->json('data')]);
    }

    public function accessToken(Request $request, string $tenantId, string $eventoId): JsonResponse
    {
        $sessionId = $request->session()->getId();

        $token = auth()->jwt()->customClaims([
            'tenant_id' => $tenantId,
            'evento_id' => $eventoId,
            'session_id' => $sessionId,
            'scope' => 'room',
        ])->attempt($request->only('email', 'password')); // adaptar a su auth

        return response()->json([
            'access_token' => $token,
            'expires_in' => 3600,
        ]);
    }
}
