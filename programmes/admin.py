from django.contrib import admin
from .models import Programme


@admin.register(Programme)
class ProgrammeAdmin(admin.ModelAdmin):

    list_display = ('title','location','start_date','end_date','status')
    list_filter = ('status',)
    search_fields = ('title', 'location')