from datetime import date

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Programme


class ProgrammePermissionTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username='owner',
            password='owner-password',
        )
        self.other_user = user_model.objects.create_user(
            username='other',
            password='other-password',
        )
        self.admin = user_model.objects.create_user(
            username='admin',
            password='admin-password',
            is_staff=True,
        )
        self.programme = Programme.objects.create(
            user=self.owner,
            title='Community garden',
            description='A local garden project',
            location='Town centre',
            start_date=date(2026, 1, 1),
            end_date=date(2026, 1, 31),
        )
        self.detail_url = reverse(
            'programme-detail',
            kwargs={'pk': self.programme.pk},
        )
        self.list_url = reverse('programme-list')

    def test_reads_are_public_but_writes_require_authentication(self):
        self.assertEqual(
            self.client.get(self.list_url).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.patch(self.detail_url, {'title': 'Changed'}).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_only_owner_or_staff_can_modify_programme(self):
        self.client.force_authenticate(user=self.other_user)
        self.assertEqual(
            self.client.patch(self.detail_url, {'title': 'Changed'}).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.owner)
        self.assertEqual(
            self.client.patch(self.detail_url, {'title': 'Owner update'}).status_code,
            status.HTTP_200_OK,
        )

        self.client.force_authenticate(user=self.admin)
        self.assertEqual(
            self.client.patch(self.detail_url, {'title': 'Admin update'}).status_code,
            status.HTTP_200_OK,
        )

    def test_creation_assigns_request_user_not_client_supplied_owner(self):
        self.client.force_authenticate(user=self.other_user)
        response = self.client.post(
            self.list_url,
            {
                'user': self.owner.pk,
                'title': 'New programme',
                'description': 'A new community project',
                'location': 'Central park',
                'start_date': '2026-02-01',
                'end_date': '2026-02-28',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        created = Programme.objects.get(pk=response.data['id'])
        self.assertEqual(created.user, self.other_user)
