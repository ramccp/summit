<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        {{-- Set the sky before the first paint. Keep the hours the same as use-appearance.tsx. --}}
        <script>
            (function () {
                var scene = '{{ $appearance ?? 'auto' }}', hour = new Date().getHours();
                if (scene === 'auto') {
                    scene = hour >= 5 && hour < 8 ? 'dawn' : hour >= 8 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'dusk' : 'night';
                }
                document.documentElement.dataset.scene = scene;
                document.documentElement.classList.toggle('dark', scene === 'night');
            })();
        </script>

        <style>
            html { background-color: #dbe8dd; }
            html.dark { background-color: #191b1e; }
        </style>

        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ config('app.name', 'Summit') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
