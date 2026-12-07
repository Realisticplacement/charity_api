from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase


class AccountEndpointTests(APITestCase):
    def test_registration_creates_user_with_hashed_password(self):
        response = self.client.post(
            reverse('register'),
            {
                'username': 'newuser',
                'email': 'newuser@example.com',
                'password': 'safe-password-123',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = get_user_model().objects.get(username='newuser')
        self.assertTrue(user.check_password('safe-password-123'))

    def test_registration_rejects_a_numeric_only_password(self):
        response = self.client.post(
            reverse('register'),
            {
                'username': 'numericpassword',
                'email': 'numeric@example.com',
                'password': '12345678',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(
            get_user_model().objects.filter(username='numericpassword').exists()
        )

    def test_login_returns_tokens_and_refresh_accepts_refresh_token(self):
        user = get_user_model().objects.create_user(
            username='existinguser',
            password='safe-password-123',
        )

        login_response = self.client.post(
            reverse('login'),
            {'username': user.username, 'password': 'safe-password-123'},
            format='json',
        )

        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
        self.assertIn('access', login_response.data)
        self.assertIn('refresh', login_response.data)

        refresh_response = self.client.post(
            reverse('token_refresh'),
            {'refresh': login_response.data['refresh']},
            format='json',
        )

        self.assertEqual(refresh_response.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_response.data)
