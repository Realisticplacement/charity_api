from rest_framework import viewsets

from .models import Programme
from .permissions import IsProgrammeOwnerOrAdminOrReadOnly
from .serializers import ProgrammeSerializer


class ProgrammeViewSet(viewsets.ModelViewSet):

    queryset = Programme.objects.all().order_by('-created_at')
    serializer_class = ProgrammeSerializer
    permission_classes = [IsProgrammeOwnerOrAdminOrReadOnly]

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)