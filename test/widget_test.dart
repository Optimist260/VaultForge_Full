// This is a basic Flutter widget test.
//
// To perform an interaction with a widget in your test, use the WidgetTester
// utility in the flutter_test package. For example, you can send tap and scroll
// gestures. You can also use WidgetTester to find child widgets in the widget
// tree, read text, and verify that the values of widget properties are correct.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:flutter_application_cp/main.dart';

void main() {
  testWidgets('VaultForge smoke test', (WidgetTester tester) async {
    // Build our app and trigger a frame.
    // Wrapped in ProviderScope since the app uses Riverpod
    await tester.pumpWidget(const ProviderScope(child: VaultForgeApp()));

    // Verify that the login screen is shown.
    expect(find.text('VAULTFORGE SECURE ACCESS'), findsOneWidget);
    expect(find.text('SECURE LOGIN'), findsOneWidget);
  });
}
