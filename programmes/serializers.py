from rest_framework import serializers
from .models import Programme


class ProgrammeSerializer(serializers.ModelSerializer):

    class Meta:
        model = Programme
        fields = '__all__'
        read_only_fields = ('user',)

    def validate(self, data):
        start_date = data.get('start_date', getattr(self.instance, 'start_date', None))
        end_date = data.get('end_date', getattr(self.instance, 'end_date', None))

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError(
                "End date cannot be before start date."
            )

        return data